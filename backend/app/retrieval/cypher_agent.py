"""LLM-driven read-only Cypher retrieval agent for the Neo4j code graph."""

from __future__ import annotations

import json
import re
from typing import Any, Literal

from neo4j.exceptions import DriverError, Neo4jError
from pydantic import BaseModel

from app.generation import llm_client
from app.indexing.graph_store import (
    CypherExecutionError,
    CypherRejected,
    list_file_paths,
    run_readonly_cypher,
)
from app.indexing.vector_store import VectorStore
from app.models import Chunk, RetrievedItem
from app.retrieval.cypher_guard import validate_cypher

SYSTEM_PROMPT = """You translate a developer's question about a Python repository into ONE read-only Cypher query for a Neo4j code graph.
Schema: nodes (:File {repo_id, path}), (:Class {repo_id, qualified_name, file_path, start_line, end_line}), (:Function {repo_id, qualified_name, file_path, start_line, end_line, is_method}); relationships CONTAINS (File->Class, File->Function, Class->Function), CALLS (Function->Function), IMPORTS (File->File). qualified_name is a dotted module path plus names, e.g. auth.service.authenticate_user. Rules: read-only (MATCH, OPTIONAL MATCH, WITH, UNWIND, RETURN only); every node pattern must include {repo_id: $repo_id}; use toLower(...) CONTAINS for fuzzy name matches; relationship paths must have an explicit upper bound of at most 3, e.g. [:CALLS*1..2]; the query MUST end with RETURN DISTINCT x.qualified_name AS qualified_name, x.file_path AS file_path, x.start_line AS start_line, x.end_line AS end_line LIMIT 20 (or fewer). Answer ONLY with JSON: {"cypher": "<query>"}.

Examples:
1) Question: Where is user authentication handled?
{"cypher": "MATCH (x:Function {repo_id: $repo_id}) WHERE toLower(x.qualified_name) CONTAINS 'authenticate' RETURN DISTINCT x.qualified_name AS qualified_name, x.file_path AS file_path, x.start_line AS start_line, x.end_line AS end_line LIMIT 20"}

2) Question: What functions does checkout call?
{"cypher": "MATCH (src:Function {repo_id: $repo_id})-[:CALLS*1..2]->(x:Function {repo_id: $repo_id}) WHERE toLower(src.qualified_name) CONTAINS 'checkout' RETURN DISTINCT x.qualified_name AS qualified_name, x.file_path AS file_path, x.start_line AS start_line, x.end_line AS end_line LIMIT 20"}

3) Question: What functions are defined in files imported by routes.py?
{"cypher": "MATCH (f:File {repo_id: $repo_id})-[:IMPORTS]->(imp:File {repo_id: $repo_id})-[:CONTAINS*1..2]->(x:Function {repo_id: $repo_id}) WHERE toLower(f.path) CONTAINS 'routes.py' RETURN DISTINCT x.qualified_name AS qualified_name, x.file_path AS file_path, x.start_line AS start_line, x.end_line AS end_line LIMIT 20"}"""

_FENCE_RE = re.compile(r"```(?:json)?\s*(.*?)\s*```", re.DOTALL | re.IGNORECASE)
_MAX_MODULE_HINTS = 40


class AgentOutputError(ValueError):
    """Raised when the LLM response does not contain a usable Cypher JSON payload."""


class AgentResult(BaseModel):
    """Result returned by the read-only Cypher graph retrieval agent."""

    items: list[RetrievedItem]
    trace: dict[str, Any]
    llm_calls: int
    tokens: int
    failed: bool


def _extract_cypher_json(raw_text: str) -> str:
    """Parse {"cypher": "..."} from raw LLM output, tolerating markdown fences."""
    text = (raw_text or "").strip()
    if not text:
        raise AgentOutputError("Empty response from LLM")

    candidates: list[str] = []
    fenced = _FENCE_RE.search(text)
    if fenced:
        candidates.append(fenced.group(1).strip())
    candidates.append(text)

    for candidate in candidates:
        try:
            parsed = json.loads(candidate)
        except json.JSONDecodeError:
            parsed = _decode_embedded_json(candidate)

        if isinstance(parsed, dict):
            cypher = parsed.get("cypher")
            if isinstance(cypher, str) and cypher.strip():
                return cypher.strip()

    raise AgentOutputError("Could not extract a valid 'cypher' query from LLM JSON output")


def _decode_embedded_json(text: str) -> Any:
    """Try decoding the first JSON object embedded inside surrounding prose."""
    decoder = json.JSONDecoder()
    for idx, ch in enumerate(text):
        if ch != "{":
            continue
        try:
            obj, _ = decoder.raw_decode(text[idx:])
            if isinstance(obj, dict):
                return obj
        except json.JSONDecodeError:
            continue
    return None


def _build_user_prompt(
    question: str,
    module_hint: list[str] | None,
    previous_error: str | None = None,
    previous_query: str | None = None,
    include_module_hint: bool = True,
) -> str:
    """Assemble the user prompt with question, optional file hints, and retry feedback."""
    parts = [f"Question: {question.strip()}"]

    if include_module_hint and module_hint:
        hints = module_hint[:_MAX_MODULE_HINTS]
        hint_lines = "\n".join(f"- {path}" for path in hints)
        parts.append(f"Repository Python files:\n{hint_lines}")

    if previous_error:
        if previous_query:
            parts.append(f"Previous query:\n{previous_query}")
        parts.append(
            f"Your previous query failed: {previous_error}. Return a corrected query."
        )

    return "\n\n".join(parts)


def generate_cypher(
    question: str,
    module_hint: list[str] | None,
    previous_error: str | None = None,
    previous_query: str | None = None,
    include_module_hint: bool = True,
) -> str:
    """Generate one Cypher query string from a developer question and optional hints."""
    prompt = _build_user_prompt(
        question=question,
        module_hint=module_hint,
        previous_error=previous_error,
        previous_query=previous_query,
        include_module_hint=include_module_hint,
    )
    raw_text, _ = llm_client.generate(prompt, system=SYSTEM_PROMPT)
    return _extract_cypher_json(raw_text)


def _rows_to_items(
    repo_id: str,
    rows: list[dict[str, Any]],
    token_budget: int,
) -> list[RetrievedItem]:
    """Resolve Cypher row qualified names against the repo chunk store within budget."""
    if token_budget <= 0 or not rows:
        return []

    ordered_names: list[str] = []
    seen_names: set[str] = set()
    for row in rows:
        qname = row.get("qualified_name")
        if isinstance(qname, str) and qname and qname not in seen_names:
            seen_names.add(qname)
            ordered_names.append(qname)

    if not ordered_names:
        return []

    chunks_by_name: dict[str, list[Chunk]] = {}
    for chunk, _ in VectorStore(repo_id).get_chunks_with_embeddings(ordered_names):
        chunks_by_name.setdefault(chunk.qualified_name, []).append(chunk)

    for chunk_list in chunks_by_name.values():
        chunk_list.sort(key=lambda c: c.start_line)

    items: list[RetrievedItem] = []
    used_tokens = 0
    for name in ordered_names:
        for chunk in chunks_by_name.get(name, ()):
            chunk_tokens = len(chunk.code) // 4
            if used_tokens + chunk_tokens > token_budget:
                return items
            used_tokens += chunk_tokens
            items.append(
                RetrievedItem(
                    chunk=chunk,
                    score=None,
                    source="graph",
                    via=None,
                    rank=len(items) + 1,
                )
            )

    return items


def run_graph_agent(
    repo_id: str,
    question: str,
    token_budget: int = 3000,
    max_rows: int = 20,
    include_module_hint: bool = True,
) -> AgentResult:
    """Run the read-only Cypher agent with one retry and return retrieved chunks."""
    module_hint: list[str] = []
    if include_module_hint:
        try:
            module_hint = list_file_paths(repo_id, limit=_MAX_MODULE_HINTS)
        except (Neo4jError, DriverError):
            module_hint = []

    attempts: list[dict[str, Any]] = []
    llm_calls = 0
    total_tokens = 0
    previous_error: str | None = None
    previous_query: str | None = None
    matched_rows: list[dict[str, Any]] = []
    succeeded = False

    for _attempt in range(2):
        prompt = _build_user_prompt(
            question=question,
            module_hint=module_hint,
            previous_error=previous_error,
            previous_query=previous_query,
            include_module_hint=include_module_hint,
        )
        raw_text, used = llm_client.generate(prompt, system=SYSTEM_PROMPT)
        llm_calls += 1
        total_tokens += used or 0

        try:
            cypher = _extract_cypher_json(raw_text)
        except AgentOutputError as exc:
            err_msg = str(exc)
            attempts.append(
                {
                    "cypher": "",
                    "status": "error",
                    "message": err_msg,
                    "rows": 0,
                }
            )
            previous_error = err_msg
            previous_query = None
            continue

        ok, val_err, cleaned = validate_cypher(cypher, max_limit=max_rows)
        if not ok:
            err_msg = val_err or "Cypher query rejected"
            attempts.append(
                {
                    "cypher": cypher,
                    "status": "rejected",
                    "message": err_msg,
                    "rows": 0,
                }
            )
            previous_error = err_msg
            previous_query = cypher
            continue

        status: Literal["ok", "rejected", "error", "empty"] = "ok"
        try:
            rows = run_readonly_cypher(repo_id, cleaned, max_rows=max_rows)
        except CypherRejected as exc:
            status = "rejected"
            err_msg = str(exc)
            attempts.append(
                {
                    "cypher": cleaned,
                    "status": status,
                    "message": err_msg,
                    "rows": 0,
                }
            )
            previous_error = err_msg
            previous_query = cleaned
            continue
        except CypherExecutionError as exc:
            status = "error"
            err_msg = str(exc)
            attempts.append(
                {
                    "cypher": cleaned,
                    "status": status,
                    "message": err_msg,
                    "rows": 0,
                }
            )
            previous_error = err_msg
            previous_query = cleaned
            continue

        if not rows:
            status = "empty"
            err_msg = "the query returned no rows"
            attempts.append(
                {
                    "cypher": cleaned,
                    "status": status,
                    "message": err_msg,
                    "rows": 0,
                }
            )
            previous_error = err_msg
            previous_query = cleaned
            continue

        attempts.append(
            {
                "cypher": cleaned,
                "status": "ok",
                "message": None,
                "rows": len(rows),
            }
        )
        matched_rows = rows
        succeeded = True
        break

    items = _rows_to_items(repo_id, matched_rows, token_budget) if succeeded else []
    trace = {
        "attempts": attempts,
        "module_hint_size": len(module_hint),
        "llm_calls": llm_calls,
        "tokens": total_tokens,
    }
    return AgentResult(
        items=items,
        trace=trace,
        llm_calls=llm_calls,
        tokens=total_tokens,
        failed=not succeeded,
    )
