"""End-to-end question answering pipelines across retrieval modes."""

import time

from app.generation.citations import parse_citations
from app.generation.llm_client import generate
from app.generation.prompts import SYSTEM_PROMPT, build_prompt
from app.indexing.vector_store import VectorStore
from app.models import Answer, QueryRequest, RetrievedItem
from app.retrieval.cypher_agent import run_graph_agent
from app.retrieval.hybrid import retrieve_hybrid

CONTEXT_TOKEN_BUDGET = 3000
HYBRID_K = 5
HYBRID_M = 4
HYBRID_DIRECTION = "both"
PAPER_BOTH_K = 5


BASELINE_SYSTEM_PROMPT = (
    "You are answering a question about a software repository. "
    "You have not been given any of its source code, so answer only from "
    "general programming knowledge. Do not claim to know repository-specific "
    "implementation details. Be clear when you cannot determine the answer."
)


def answer_baseline(repo_id: str, question: str) -> Answer:
    """Answer without retrieving repository code."""
    started = time.perf_counter()

    text, tokens_used = generate(
        prompt=question,
        system=BASELINE_SYSTEM_PROMPT,
    )

    elapsed_ms = round((time.perf_counter() - started) * 1000)

    return Answer(
        text=text,
        citations=[],
        retrieved=[],
        low_confidence=False,
        unsupported_items=[],
        mode="baseline",
        latency_ms=elapsed_ms,
        tokens_used=tokens_used,
    )


def answer_semantic(
    repo_id: str,
    question: str,
    k: int = 5,
) -> Answer:
    """Retrieve relevant code chunks and answer using those chunks."""
    started = time.perf_counter()

    store = VectorStore(repo_id)
    retrieved = store.semantic_search(question, k=k)

    prompt = build_prompt(question, retrieved)
    text, tokens_used = generate(
        prompt=prompt,
        system=SYSTEM_PROMPT,
    )

    citations = parse_citations(text, retrieved)
    elapsed_ms = round((time.perf_counter() - started) * 1000)

    return Answer(
        text=text,
        citations=citations,
        retrieved=retrieved,
        low_confidence=False,
        unsupported_items=[],
        mode="semantic",
        latency_ms=elapsed_ms,
        tokens_used=tokens_used,
    )


def answer_hybrid(repo_id: str, question: str) -> Answer:
    """Retrieve code chunks using semantic search and graph expansion, then answer."""
    started = time.perf_counter()

    retrieved = retrieve_hybrid(
        repo_id=repo_id,
        question=question,
        k=HYBRID_K,
        m=HYBRID_M,
        direction=HYBRID_DIRECTION,
    )

    prompt = build_prompt(question, retrieved)
    text, tokens_used = generate(
        prompt=prompt,
        system=SYSTEM_PROMPT,
    )

    citations = parse_citations(text, retrieved)
    elapsed_ms = round((time.perf_counter() - started) * 1000)

    return Answer(
        text=text,
        citations=citations,
        retrieved=retrieved,
        low_confidence=False,
        unsupported_items=[],
        mode="hybrid",
        latency_ms=elapsed_ms,
        tokens_used=tokens_used,
    )


def answer_adaptive(repo_id: str, question: str, k: int = 5) -> Answer:
    """Adaptive retrieval pipeline; implementation will be added later."""
    raise NotImplementedError("Adaptive pipeline has not been implemented yet")


def answer_paper_graph(repo_id: str, question: str) -> Answer:
    """Retrieve code chunks via the Cypher graph agent and generate a grounded answer."""
    started = time.perf_counter()

    agent_result = run_graph_agent(
        repo_id=repo_id,
        question=question,
        token_budget=CONTEXT_TOKEN_BUDGET,
    )
    retrieved = [] if agent_result.failed else agent_result.items
    graph_failed = bool(agent_result.failed or not retrieved)

    prompt = build_prompt(question, retrieved)
    text, final_tokens = generate(
        prompt=prompt,
        system=SYSTEM_PROMPT,
    )

    citations = parse_citations(text, retrieved)
    elapsed_ms = round((time.perf_counter() - started) * 1000)

    total_tokens = (agent_result.tokens or 0) + (final_tokens or 0)
    trace = {
        "agent": agent_result.trace,
        "llm_calls": agent_result.llm_calls + 1,
        "graph_failed": graph_failed,
    }

    return Answer(
        text=text,
        citations=citations,
        retrieved=retrieved,
        low_confidence=False,
        unsupported_items=[],
        mode="paper_graph",
        latency_ms=elapsed_ms,
        tokens_used=total_tokens,
        trace=trace,
    )


def _estimate_tokens(item: RetrievedItem) -> int:
    return len(item.chunk.code) // 4


def _merge_and_trim_items(
    semantic_items: list[RetrievedItem],
    graph_items: list[RetrievedItem],
    token_budget: int,
) -> tuple[list[RetrievedItem], int]:
    """Merge semantic then graph items, drop duplicates by chunk id, and trim to budget."""
    merged: list[RetrievedItem] = []
    seen_ids: set[str] = set()
    duplicates = 0

    for item in semantic_items + graph_items:
        if item.chunk.id in seen_ids:
            duplicates += 1
            continue
        seen_ids.add(item.chunk.id)
        merged.append(item)

    total_tokens = sum(_estimate_tokens(item) for item in merged)
    while len(merged) > 1 and total_tokens > token_budget:
        dropped = merged.pop()
        total_tokens -= _estimate_tokens(dropped)

    renumbered = [
        RetrievedItem(
            chunk=item.chunk,
            score=item.score,
            source=item.source,
            via=item.via,
            rank=rank,
        )
        for rank, item in enumerate(merged, start=1)
    ]
    return renumbered, duplicates


def answer_paper_both(repo_id: str, question: str) -> Answer:
    """Retrieve code chunks via semantic search and graph agent, merge, and answer."""
    started = time.perf_counter()

    store = VectorStore(repo_id)
    semantic_items = store.semantic_search(question, k=PAPER_BOTH_K)

    agent_result = run_graph_agent(
        repo_id=repo_id,
        question=question,
        token_budget=CONTEXT_TOKEN_BUDGET,
    )
    graph_items = [] if agent_result.failed else agent_result.items
    graph_failed = bool(agent_result.failed or not graph_items)

    retrieved, duplicates = _merge_and_trim_items(
        semantic_items=semantic_items,
        graph_items=graph_items,
        token_budget=CONTEXT_TOKEN_BUDGET,
    )

    prompt = build_prompt(question, retrieved)
    text, final_tokens = generate(
        prompt=prompt,
        system=SYSTEM_PROMPT,
    )

    citations = parse_citations(text, retrieved)
    elapsed_ms = round((time.perf_counter() - started) * 1000)

    total_tokens = (agent_result.tokens or 0) + (final_tokens or 0)
    trace = {
        "agent": agent_result.trace,
        "llm_calls": agent_result.llm_calls + 1,
        "graph_failed": graph_failed,
        "semantic_items": len(semantic_items),
        "graph_items": len(graph_items),
        "duplicates": duplicates,
    }

    return Answer(
        text=text,
        citations=citations,
        retrieved=retrieved,
        low_confidence=False,
        unsupported_items=[],
        mode="paper_both",
        latency_ms=elapsed_ms,
        tokens_used=total_tokens,
        trace=trace,
    )


def run_query(req: QueryRequest) -> Answer:
    """Dispatch a query to the pipeline selected in the request."""
    if req.mode == "baseline":
        return answer_baseline(req.repo_id, req.question)

    if req.mode == "semantic":
        return answer_semantic(req.repo_id, req.question)

    if req.mode == "hybrid":
        return answer_hybrid(req.repo_id, req.question)

    if req.mode == "paper_graph":
        return answer_paper_graph(req.repo_id, req.question)

    if req.mode == "paper_both":
        return answer_paper_both(req.repo_id, req.question)

    if req.mode == "adaptive":
        return answer_adaptive(req.repo_id, req.question)

    raise ValueError(f"Unsupported query mode: {req.mode}")