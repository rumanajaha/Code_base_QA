"""Prompt construction and shared serialized-context budgeting."""

from app.models import RetrievedItem

CONTEXT_TOKEN_BUDGET = 3000

SYSTEM_PROMPT = """You are a codebase question-answering assistant.

Use only the provided code context to describe this repository.
Do not infer repository-specific behavior that is not shown.

Citation rules:
- Cite each factual statement about provided code immediately using [path:start-end].
- Copy the path and line range exactly from a context header.
- Cite only code that supports the statement.
- Do not invent citations.
- If the context is insufficient to answer the question fully, say so.
  You may still describe what the provided code does, with citations.
- Do not claim that something is absent from the entire repository merely
  because it is absent from the retrieved excerpts.
-Use ordinary square brackets only. Do not use decorative brackets such as 【】.
A correct citation looks exactly like [auth/users.py:6-8].
Keep answers concise.
"""
# Keep this citation format synchronized with the parser in citations.py.
CITATION_FORMAT = r"\[([^\]:]+):(\d+)-(\d+)\]"


def estimate_tokens(text: str) -> int:
    """Approximate token count from serialized text length."""
    return len(text) // 4


def format_context_block(item: RetrievedItem) -> str:
    """Serialize one retrieved item into the prompt's header + code block."""
    chunk = item.chunk
    header = (
        f"### [{chunk.file_path}:{chunk.start_line}-{chunk.end_line}] "
        f"{chunk.qualified_name}"
    )
    return f"{header}\n{chunk.code}"


def serialize_context(items: list[RetrievedItem]) -> str:
    """Serialize retrieved items exactly as build_prompt passes them to the LLM."""
    return "\n\n".join(format_context_block(item) for item in items)


def _truncate_item_to_budget(
    item: RetrievedItem,
    token_budget: int,
    rank: int,
) -> RetrievedItem | None:
    """Truncate an oversized single chunk at line boundaries so it fits token_budget."""
    chunk = item.chunk
    max_chars = token_budget * 4
    header_len = len(
        f"### [{chunk.file_path}:{chunk.start_line}-{chunk.end_line}] "
        f"{chunk.qualified_name}\n"
    )
    available_code_chars = max_chars - header_len
    if available_code_chars <= 0:
        return None

    lines = chunk.code.splitlines()
    if lines:
        kept_lines: list[str] = []
        used = 0
        for line in lines:
            extra = len(line) if not kept_lines else len(line) + 1
            if used + extra > available_code_chars:
                break
            kept_lines.append(line)
            used += extra

        if kept_lines:
            new_code = "\n".join(kept_lines)
            new_end_line = min(chunk.end_line, chunk.start_line + len(kept_lines) - 1)
        else:
            new_code = chunk.code[:available_code_chars]
            new_end_line = chunk.start_line
    else:
        new_code = chunk.code[:available_code_chars]
        new_end_line = chunk.start_line

    truncated_chunk = chunk.model_copy(
        update={"code": new_code, "end_line": new_end_line}
    )
    return RetrievedItem(
        chunk=truncated_chunk,
        score=item.score,
        source=item.source,
        via=item.via,
        rank=rank,
    )


def fit_items_to_budget(
    items: list[RetrievedItem],
    token_budget: int = CONTEXT_TOKEN_BUDGET,
) -> list[RetrievedItem]:
    """Fit retrieved items within token_budget using serialized prompt context size.

    Oversized first items are truncated to fit within token_budget so no chunk can
    silently exceed the budget. Subsequent items that would exceed the remaining
    budget are dropped.
    """
    if not items or token_budget <= 0:
        return []

    kept: list[RetrievedItem] = []
    for item in items:
        candidate = RetrievedItem(
            chunk=item.chunk,
            score=item.score,
            source=item.source,
            via=item.via,
            rank=len(kept) + 1,
        )
        candidate_serialized = serialize_context(kept + [candidate])
        if estimate_tokens(candidate_serialized) <= token_budget:
            kept.append(candidate)
            continue

        if not kept:
            truncated = _truncate_item_to_budget(candidate, token_budget, rank=1)
            if truncated is not None:
                kept.append(truncated)
        break

    return kept


def build_prompt(question: str, items: list[RetrievedItem]) -> str:
    """Build a question prompt containing the retrieved code chunks."""
    context = serialize_context(items)

    return f"""Code context:

{context}

Question: {question}
"""