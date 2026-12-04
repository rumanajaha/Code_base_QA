"""Comparative evaluation analysis script for Codebase QA benchmarks.

Reads clean answer JSONL records and judge score JSONL records, resolves gold
evidence spans for naive vs AST chunking, computes quality, evidence, citation,
abstention, latency, token, and failure/fallback metrics across overall, dev,
test, and question-type slices, and writes CSV tables plus SVG comparison charts.
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import re
import statistics
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

import chromadb

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import settings
from app.indexing.vector_store import collection_name
from app.ingestion.file_filter import list_source_files
from app.parsing.ast_chunker import chunk_file

SCORE_FIELDS = ("correctness", "completeness", "faithfulness", "overall")
NAIVE_SPAN_RE = re.compile(r":(\d+)-(\d+)$")
ABSTENTION_PATTERNS = (
    "does not contain",
    "doesn't contain",
    "not contain",
    "not present",
    "not found",
    "not implemented",
    "not defined",
    "not provided",
    "not available",
    "not mentioned",
    "does not exist",
    "doesn't exist",
    "does not include",
    "doesn't include",
    "does not have",
    "doesn't have",
    "cannot determine",
    "can't determine",
    "unable to determine",
    "unable to find",
    "could not find",
    "couldn't find",
    "insufficient",
    "no unit test",
    "no tests",
    "no cli",
    "not in the provided",
    "not shown in the provided",
)


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    """Read valid JSON object lines from a JSONL file."""
    records: list[dict[str, Any]] = []
    with path.open(encoding="utf-8-sig") as handle:
        for line in handle:
            text = line.strip()
            if not text:
                continue
            try:
                obj = json.loads(text)
            except json.JSONDecodeError:
                continue
            if isinstance(obj, dict):
                records.append(obj)
    return records


def load_questions(path: Path) -> list[dict[str, Any]]:
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, list):
        raise ValueError("Questions file must contain a JSON list")
    return data


def _normalize_path(path: str | None) -> str:
    return (path or "").replace("\\", "/").lstrip("./")


def _extract_item_span(item: dict[str, Any]) -> tuple[str, int, int] | None:
    file_path = _normalize_path(item.get("file_path"))
    if not file_path:
        return None
    start = item.get("start_line")
    end = item.get("end_line")
    if (
        isinstance(start, int)
        and not isinstance(start, bool)
        and isinstance(end, int)
        and not isinstance(end, bool)
    ):
        return (file_path, start, end)

    qname = item.get("qualified_name") or ""
    match = NAIVE_SPAN_RE.search(str(qname))
    if match:
        return (file_path, int(match.group(1)), int(match.group(2)))
    return None


def _is_naive_record(record: dict[str, Any]) -> bool:
    return record.get("system") == "S1" or str(record.get("repo_id", "")).endswith("__naive")


def _parse_ast_spans_from_dir(repo_id: str, repo_dir: Path) -> dict[str, tuple[str, int, int]]:
    """Parse Python files in repo_dir using AST chunker to map qualified_name -> span."""
    spans: dict[str, tuple[str, int, int]] = {}
    if not repo_dir.is_dir():
        return spans

    for rel_path in list_source_files(repo_dir):
        full_path = repo_dir / rel_path
        code = full_path.read_text(encoding="utf-8", errors="replace")
        rel_str = _normalize_path(str(rel_path))
        for chunk in chunk_file(repo_id, rel_str, code):
            qname = chunk.qualified_name
            if not qname:
                continue
            prev = spans.get(qname)
            if prev is None:
                spans[qname] = (rel_str, chunk.start_line, chunk.end_line)
            else:
                spans[qname] = (
                    rel_str,
                    min(prev[1], chunk.start_line),
                    max(prev[2], chunk.end_line),
                )
    return spans


def _parse_ast_spans_from_chroma(
    repo_id: str,
    chroma_path: Path,
) -> dict[str, tuple[str, int, int]]:
    """Load AST chunk spans for repo_id from ChromaDB if present."""
    spans: dict[str, tuple[str, int, int]] = {}
    if not chroma_path.exists():
        return spans
    try:
        client = chromadb.PersistentClient(path=str(chroma_path))
        col_name = collection_name(repo_id)
        existing = {c.name for c in client.list_collections()}
        if col_name not in existing:
            return spans
        col = client.get_collection(col_name)
        data = col.get(include=["metadatas"])
    except Exception:
        return spans

    for meta in data.get("metadatas") or []:
        if not isinstance(meta, dict):
            continue
        qname = meta.get("qualified_name")
        file_path = _normalize_path(meta.get("file_path"))
        start = meta.get("start_line")
        end = meta.get("end_line")
        if (
            isinstance(qname, str)
            and qname
            and file_path
            and isinstance(start, int)
            and isinstance(end, int)
        ):
            prev = spans.get(qname)
            if prev is None:
                spans[qname] = (file_path, start, end)
            else:
                spans[qname] = (file_path, min(prev[1], start), max(prev[2], end))
    return spans


def build_gold_span_index(
    questions: list[dict[str, Any]],
    repos_dir: Path | None = None,
    chroma_path: Path | None = None,
    gold_spans_path: Path | None = None,
) -> dict[str, dict[str, tuple[str, int, int]]]:
    """Build {base_repo_id: {qualified_name: (file_path, start_line, end_line)}}."""
    index: dict[str, dict[str, tuple[str, int, int]]] = defaultdict(dict)

    if gold_spans_path and gold_spans_path.exists():
        raw = json.loads(gold_spans_path.read_text(encoding="utf-8-sig"))
        if isinstance(raw, dict):
            for repo_id, mapping in raw.items():
                if not isinstance(mapping, dict):
                    continue
                for qname, span in mapping.items():
                    if isinstance(span, dict):
                        fp = _normalize_path(span.get("file_path"))
                        s = span.get("start_line")
                        e = span.get("end_line")
                        if fp and isinstance(s, int) and isinstance(e, int):
                            index[str(repo_id)][str(qname)] = (fp, s, e)

    effective_repos_dir = repos_dir or Path(settings.REPOS_DIR)
    fixtures_dir = BACKEND_DIR / "tests" / "fixtures"
    effective_chroma = chroma_path
    if effective_chroma is None:
        cp = Path(settings.CHROMA_PATH)
        effective_chroma = cp if cp.is_absolute() else Path.cwd() / cp

    repo_ids = sorted({str(q["repo_id"]) for q in questions if q.get("repo_id")})
    for repo_id in repo_ids:
        for candidate_dir in (effective_repos_dir / repo_id, fixtures_dir / repo_id):
            if candidate_dir.is_dir():
                for qname, span in _parse_ast_spans_from_dir(repo_id, candidate_dir).items():
                    index[repo_id].setdefault(qname, span)

        for qname, span in _parse_ast_spans_from_chroma(repo_id, effective_chroma).items():
            index[repo_id].setdefault(qname, span)

    return dict(index)


def _spans_overlap(a: tuple[str, int, int], b: tuple[str, int, int]) -> bool:
    return a[0] == b[0] and max(a[1], b[1]) <= min(a[2], b[2])


def compute_evidence_metrics(
    record: dict[str, Any],
    question: dict[str, Any],
    span_index: dict[str, dict[str, tuple[str, int, int]]],
) -> tuple[float | None, float | None, float | None]:
    """Compute (precision, recall, f1) for an answerable question.

    Returns (None, None, None) for unanswerable questions or when naive gold
    symbol spans cannot be resolved locally.
    """
    if question.get("type") == "unanswerable":
        return None, None, None

    gold_list = [str(g) for g in (question.get("gold_evidence") or []) if g]
    if not gold_list:
        return None, None, None

    retrieved = record.get("retrieved") or []

    if _is_naive_record(record):
        base_repo = str(record.get("base_repo_id") or question.get("repo_id") or "")
        repo_spans = span_index.get(base_repo, {})
        gold_spans: list[tuple[str, int, int]] = []
        for gold_qname in gold_list:
            span = repo_spans.get(gold_qname)
            if span is None:
                return None, None, None
            gold_spans.append(span)

        retrieved_spans: list[tuple[str, int, int]] = []
        seen_spans: set[tuple[str, int, int]] = set()
        for item in retrieved:
            if not isinstance(item, dict):
                continue
            span = _extract_item_span(item)
            if span is not None and span not in seen_spans:
                seen_spans.add(span)
                retrieved_spans.append(span)

        if not retrieved_spans:
            return 0.0, 0.0, 0.0

        matched_gold = sum(
            1
            for g_span in gold_spans
            if any(_spans_overlap(r_span, g_span) for r_span in retrieved_spans)
        )
        matched_retrieved = sum(
            1
            for r_span in retrieved_spans
            if any(_spans_overlap(r_span, g_span) for g_span in gold_spans)
        )
        precision = matched_retrieved / len(retrieved_spans)
        recall = matched_gold / len(gold_spans)
    else:
        retrieved_names: list[str] = []
        seen_names: set[str] = set()
        for item in retrieved:
            qname = item.get("qualified_name") if isinstance(item, dict) else None
            if isinstance(qname, str) and qname and qname not in seen_names:
                seen_names.add(qname)
                retrieved_names.append(qname)

        if not retrieved_names:
            for qname in record.get("retrieved_qualified_names") or []:
                if isinstance(qname, str) and qname and qname not in seen_names:
                    seen_names.add(qname)
                    retrieved_names.append(qname)

        if not retrieved_names:
            return 0.0, 0.0, 0.0

        gold_set = set(gold_list)
        matched = len(gold_set & seen_names)
        precision = matched / len(retrieved_names)
        recall = matched / len(gold_set)

    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    return precision, recall, f1


def is_keyword_abstention(answer_text: str) -> bool:
    """Heuristically detect whether an answer acknowledges missing/insufficient code."""
    lowered = (answer_text or "").lower()
    return any(pattern in lowered for pattern in ABSTENTION_PATTERNS)


def is_valid_judge_record(record: dict[str, Any]) -> bool:
    return (
        not record.get("error")
        and all(
            isinstance(record.get(field), (int, float))
            and not isinstance(record.get(field), bool)
            for field in SCORE_FIELDS
        )
    )


def load_clean_answers(
    answer_paths: list[Path],
) -> tuple[dict[tuple[str, str], dict[str, Any]], dict[str, int], dict[tuple[str, str], int]]:
    """Load answers, tracking raw generation failures and keeping clean records."""
    clean_by_pair: dict[tuple[str, str], dict[str, Any]] = {}
    raw_failures_by_system: dict[str, int] = defaultdict(int)
    raw_total_by_system: dict[str, int] = defaultdict(int)
    raw_failures_by_split_sys: dict[tuple[str, str], int] = defaultdict(int)
    raw_total_by_split_sys: dict[tuple[str, str], int] = defaultdict(int)

    for path in answer_paths:
        for record in read_jsonl(path):
            qid = str(record.get("question_id") or "")
            system = str(record.get("system") or "")
            split = str(record.get("split") or "unknown")
            if not qid or not system:
                continue

            raw_total_by_system[system] += 1
            raw_total_by_split_sys[(split, system)] += 1
            if record.get("error"):
                raw_failures_by_system[system] += 1
                raw_failures_by_split_sys[(split, system)] += 1
                continue

            clean_by_pair[(qid, system)] = record

    return (
        clean_by_pair,
        {
            "failures_by_system": dict(raw_failures_by_system),
            "total_by_system": dict(raw_total_by_system),
            "failures_by_split_sys": dict(raw_failures_by_split_sys),
            "total_by_split_sys": dict(raw_total_by_split_sys),
        },
        {},
    )


def load_aggregated_judges(
    judge_paths: list[Path],
) -> dict[tuple[str, str], dict[str, float]]:
    """Aggregate valid judge scores per (question_id, system), averaging repeats."""
    grouped: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    seen_repeats: set[tuple[str, str, int, str]] = set()

    for path in judge_paths:
        for record in read_jsonl(path):
            if not is_valid_judge_record(record):
                continue
            qid = str(record.get("question_id") or "")
            system = str(record.get("system") or "")
            repeat = int(record.get("repeat", 1))
            answer_id = str(record.get("answer_id") or "")
            if not qid or not system:
                continue
            dedup_key = (qid, system, repeat, answer_id)
            if answer_id and dedup_key in seen_repeats:
                continue
            seen_repeats.add(dedup_key)
            grouped[(qid, system)].append(record)

    averaged: dict[tuple[str, str], dict[str, float]] = {}
    for pair, items in grouped.items():
        averaged[pair] = {
            field: statistics.mean(float(item[field]) for item in items)
            for field in SCORE_FIELDS
        }
    return averaged


def _mean_or_none(values: list[float]) -> float | None:
    return statistics.mean(values) if values else None


def _median_or_none(values: list[float]) -> float | None:
    return statistics.median(values) if values else None


def _fmt(value: float | int | None, decimals: int = 3) -> str:
    if value is None:
        return ""
    if isinstance(value, int) and not isinstance(value, bool):
        return str(value)
    return f"{value:.{decimals}f}"


def compute_group_metrics(
    records: list[dict[str, Any]],
    questions_by_id: dict[str, dict[str, Any]],
    judges_by_pair: dict[tuple[str, str], dict[str, float]],
    span_index: dict[str, dict[str, tuple[str, int, int]]],
    raw_failures: int = 0,
    raw_attempts: int = 0,
) -> dict[str, Any]:
    """Compute full evaluation metrics for a slice of clean answer records."""
    n_answers = len(records)
    score_lists: dict[str, list[float]] = {f: [] for f in SCORE_FIELDS}
    precisions: list[float] = []
    recalls: list[float] = []
    f1s: list[float] = []
    unresolved_naive = 0

    total_citations = 0
    valid_citations = 0
    answerable_count = 0
    answerable_with_valid_citation = 0

    latencies: list[float] = []
    tokens_list: list[float] = []
    provider_tokens_list: list[float] = []
    llm_calls_list: list[float] = []
    provider_requests_list: list[float] = []
    cache_hits_total = 0
    llm_calls_total = 0

    graph_failed_count = 0
    semantic_fallback_count = 0

    unanswerable_total = 0
    unanswerable_keyword_abstain = 0
    unanswerable_judge_pass = 0
    unanswerable_judged = 0
    unanswerable_with_citations = 0

    for record in records:
        qid = str(record["question_id"])
        system = str(record["system"])
        question = questions_by_id.get(qid, {})
        qtype = str(question.get("type") or record.get("type") or "unknown")
        is_unanswerable = qtype == "unanswerable"

        judge = judges_by_pair.get((qid, system))
        if judge:
            for field in SCORE_FIELDS:
                score_lists[field].append(judge[field])

        citations = record.get("citations") or []
        valid_here = sum(1 for c in citations if isinstance(c, dict) and c.get("valid") is True)
        total_citations += len(citations)
        valid_citations += valid_here

        if is_unanswerable:
            unanswerable_total += 1
            if is_keyword_abstention(str(record.get("answer") or "")):
                unanswerable_keyword_abstain += 1
            if citations:
                unanswerable_with_citations += 1
            if judge:
                unanswerable_judged += 1
                if judge["overall"] >= 7.0:
                    unanswerable_judge_pass += 1
        else:
            answerable_count += 1
            if valid_here > 0:
                answerable_with_valid_citation += 1
            prec, rec, f1 = compute_evidence_metrics(record, question, span_index)
            if prec is None:
                if _is_naive_record(record) and (question.get("gold_evidence") or []):
                    unresolved_naive += 1
            else:
                precisions.append(prec)
                recalls.append(rec)
                f1s.append(f1)

        lat = record.get("latency_ms")
        if isinstance(lat, (int, float)) and not isinstance(lat, bool):
            latencies.append(float(lat))

        tok = record.get("tokens_used")
        if isinstance(tok, (int, float)) and not isinstance(tok, bool):
            tokens_list.append(float(tok))

        ptok = record.get("provider_tokens_used", tok)
        if isinstance(ptok, (int, float)) and not isinstance(ptok, bool):
            provider_tokens_list.append(float(ptok))

        calls = record.get("llm_calls")
        if isinstance(calls, (int, float)) and not isinstance(calls, bool):
            llm_calls_list.append(float(calls))
            llm_calls_total += int(calls)

        preq = record.get("provider_requests", calls)
        if isinstance(preq, (int, float)) and not isinstance(preq, bool):
            provider_requests_list.append(float(preq))

        chits = record.get("cache_hits", 0)
        if isinstance(chits, (int, float)) and not isinstance(chits, bool):
            cache_hits_total += int(chits)

        trace = record.get("trace") if isinstance(record.get("trace"), dict) else {}
        if record.get("graph_failed") or trace.get("graph_failed"):
            graph_failed_count += 1
        if record.get("semantic_only_fallback") or trace.get("semantic_only_fallback"):
            semantic_fallback_count += 1

    citation_validity = (valid_citations / total_citations) if total_citations > 0 else None
    citation_coverage = (
        answerable_with_valid_citation / answerable_count if answerable_count > 0 else None
    )
    gen_failure_rate = (raw_failures / raw_attempts) if raw_attempts > 0 else 0.0

    return {
        "n_answers": n_answers,
        "n_judged": len(score_lists["overall"]),
        "n_answerable": answerable_count,
        "n_evidence_eval": len(f1s),
        "unresolved_naive_spans": unresolved_naive,
        "correctness": _mean_or_none(score_lists["correctness"]),
        "completeness": _mean_or_none(score_lists["completeness"]),
        "faithfulness": _mean_or_none(score_lists["faithfulness"]),
        "overall": _mean_or_none(score_lists["overall"]),
        "evidence_precision": _mean_or_none(precisions),
        "evidence_recall": _mean_or_none(recalls),
        "evidence_f1": _mean_or_none(f1s),
        "citation_validity": citation_validity,
        "citation_coverage": citation_coverage,
        "valid_citations": valid_citations,
        "total_citations": total_citations,
        "avg_latency_ms": _mean_or_none(latencies),
        "median_latency_ms": _median_or_none(latencies),
        "avg_tokens_used": _mean_or_none(tokens_list),
        "total_tokens_used": int(sum(tokens_list)),
        "avg_provider_tokens_used": _mean_or_none(provider_tokens_list),
        "total_provider_tokens_used": int(sum(provider_tokens_list)),
        "avg_llm_calls": _mean_or_none(llm_calls_list),
        "avg_provider_requests": _mean_or_none(provider_requests_list),
        "cache_hits": cache_hits_total,
        "cache_hit_rate": (cache_hits_total / llm_calls_total) if llm_calls_total > 0 else 0.0,
        "generation_failure_rate": gen_failure_rate,
        "graph_failure_rate": (graph_failed_count / n_answers) if n_answers > 0 else 0.0,
        "semantic_fallback_rate": (semantic_fallback_count / n_answers) if n_answers > 0 else 0.0,
        "n_unanswerable": unanswerable_total,
        "keyword_abstention_rate": (
            unanswerable_keyword_abstain / unanswerable_total if unanswerable_total > 0 else None
        ),
        "judge_abstention_pass_rate": (
            unanswerable_judge_pass / unanswerable_judged if unanswerable_judged > 0 else None
        ),
        "unanswerable_citation_rate": (
            unanswerable_with_citations / unanswerable_total if unanswerable_total > 0 else None
        ),
    }


def _write_csv(path: Path, rows: list[dict[str, Any]], columns: list[str]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=columns)
        writer.writeheader()
        for row in rows:
            formatted = {}
            for col in columns:
                val = row.get(col)
                if isinstance(val, float):
                    formatted[col] = _fmt(val, 4 if "rate" in col or col in ("evidence_precision", "evidence_recall", "evidence_f1", "citation_validity", "citation_coverage") else 2)
                elif val is None:
                    formatted[col] = ""
                else:
                    formatted[col] = str(val)
            writer.writerow(formatted)


def render_grouped_bar_svg(
    title: str,
    categories: list[str],
    series: list[tuple[str, list[float | None], str]],
    max_value: float | None = None,
    y_label: str = "",
) -> str:
    """Render a clean, dependency-free SVG grouped bar chart."""
    width = max(680, 120 + len(categories) * 95)
    height = 380
    pad_left, pad_right, pad_top, pad_bottom = 64, 24, 56, 78
    plot_w = width - pad_left - pad_right
    plot_h = height - pad_top - pad_bottom

    numeric_vals = [v for _, vals, _ in series for v in vals if v is not None]
    ceiling = max_value if max_value is not None else (max(numeric_vals) * 1.15 if numeric_vals else 1.0)
    if ceiling <= 0:
        ceiling = 1.0

    parts = [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">',
        '<rect width="100%" height="100%" fill="#ffffff"/>',
        f'<text x="{pad_left}" y="26" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#1f2937">{html.escape(title)}</text>',
    ]

    # Legend
    lx = pad_left
    for label, _, color in series:
        parts.append(f'<rect x="{lx}" y="36" width="11" height="11" rx="2" fill="{color}"/>')
        parts.append(f'<text x="{lx + 15}" y="45" font-family="Arial, sans-serif" font-size="11" fill="#374151">{html.escape(label)}</text>')
        lx += max(75, len(label) * 7 + 28)

    # Gridlines & Y ticks
    for step in range(5):
        frac = step / 4
        y = pad_top + plot_h * (1 - frac)
        tick_val = ceiling * frac
        parts.append(f'<line x1="{pad_left}" y1="{y:.1f}" x2="{width - pad_right}" y2="{y:.1f}" stroke="#e5e7eb" stroke-width="1"/>')
        label_txt = f"{tick_val:.1f}" if ceiling <= 10 else f"{tick_val:.0f}"
        parts.append(f'<text x="{pad_left - 8}" y="{y + 4:.1f}" text-anchor="end" font-family="Arial, sans-serif" font-size="10" fill="#6b7280">{label_txt}</text>')

    if y_label:
        parts.append(f'<text x="16" y="{pad_top + plot_h / 2:.1f}" transform="rotate(-90 16 {pad_top + plot_h / 2:.1f})" text-anchor="middle" font-family="Arial, sans-serif" font-size="11" fill="#4b5563">{html.escape(y_label)}</text>')

    n_cats = max(1, len(categories))
    n_series = max(1, len(series))
    group_w = plot_w / n_cats
    inner_w = group_w * 0.72
    bar_w = max(8.0, inner_w / n_series - 2)

    for c_idx, cat in enumerate(categories):
        gx = pad_left + c_idx * group_w + (group_w - inner_w) / 2
        for s_idx, (_, vals, color) in enumerate(series):
            val = vals[c_idx] if c_idx < len(vals) else None
            if val is None:
                continue
            bar_h = max(0.0, min(plot_h, (val / ceiling) * plot_h))
            bx = gx + s_idx * (bar_w + 2)
            by = pad_top + plot_h - bar_h
            parts.append(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{bar_w:.1f}" height="{bar_h:.1f}" rx="2" fill="{color}"/>')
            val_txt = f"{val:.2f}" if ceiling <= 1.2 else (f"{val:.1f}" if ceiling <= 20 else f"{val:.0f}")
            parts.append(f'<text x="{bx + bar_w / 2:.1f}" y="{max(pad_top + 10, by - 4):.1f}" text-anchor="middle" font-family="Arial, sans-serif" font-size="9" fill="#374151">{val_txt}</text>')

        cx = pad_left + (c_idx + 0.5) * group_w
        parts.append(f'<text x="{cx:.1f}" y="{pad_top + plot_h + 20}" text-anchor="middle" font-family="Arial, sans-serif" font-size="12" font-weight="bold" fill="#111827">{html.escape(cat)}</text>')

    parts.append(f'<line x1="{pad_left}" y1="{pad_top + plot_h}" x2="{width - pad_right}" y2="{pad_top + plot_h}" stroke="#9ca3af" stroke-width="1.2"/>')
    parts.append("</svg>")
    return "\n".join(parts)


def run_analysis(
    answer_paths: list[Path],
    judge_paths: list[Path],
    questions_path: Path,
    out_dir: Path,
    repos_dir: Path | None = None,
    chroma_path: Path | None = None,
    gold_spans_path: Path | None = None,
) -> dict[str, Any]:
    """Run full comparative evaluation analysis and write CSV tables + SVG charts."""
    questions = load_questions(questions_path)
    questions_by_id = {str(q["id"]): q for q in questions}
    span_index = build_gold_span_index(
        questions,
        repos_dir=repos_dir,
        chroma_path=chroma_path,
        gold_spans_path=gold_spans_path,
    )

    clean_by_pair, raw_stats, _ = load_clean_answers(answer_paths)
    judges_by_pair = load_aggregated_judges(judge_paths)

    systems = sorted({sys_name for _, sys_name in clean_by_pair})
    splits = sorted({str(questions_by_id.get(qid, {}).get("split") or rec.get("split") or "unknown") for (qid, _), rec in clean_by_pair.items()})
    qtypes = sorted({str(questions_by_id.get(qid, {}).get("type") or rec.get("type") or "unknown") for (qid, _), rec in clean_by_pair.items()})

    # 1. Per-system overall
    overall_rows: list[dict[str, Any]] = []
    for sys_name in systems:
        recs = [rec for (_, s), rec in clean_by_pair.items() if s == sys_name]
        metrics = compute_group_metrics(
            recs,
            questions_by_id,
            judges_by_pair,
            span_index,
            raw_failures=raw_stats["failures_by_system"].get(sys_name, 0),
            raw_attempts=raw_stats["total_by_system"].get(sys_name, len(recs)),
        )
        overall_rows.append({"system": sys_name, **metrics})

    # 2. Per-split x per-system (separate dev and test)
    split_rows: list[dict[str, Any]] = []
    for split in splits:
        for sys_name in systems:
            recs = [
                rec
                for (qid, s), rec in clean_by_pair.items()
                if s == sys_name
                and str(questions_by_id.get(qid, {}).get("split") or rec.get("split") or "unknown") == split
            ]
            if not recs:
                continue
            metrics = compute_group_metrics(
                recs,
                questions_by_id,
                judges_by_pair,
                span_index,
                raw_failures=raw_stats["failures_by_split_sys"].get((split, sys_name), 0),
                raw_attempts=raw_stats["total_by_split_sys"].get((split, sys_name), len(recs)),
            )
            split_rows.append({"split": split, "system": sys_name, **metrics})

    # 3. Per-question-type x per-system
    type_rows: list[dict[str, Any]] = []
    for qtype in qtypes:
        for sys_name in systems:
            recs = [
                rec
                for (qid, s), rec in clean_by_pair.items()
                if s == sys_name
                and str(questions_by_id.get(qid, {}).get("type") or rec.get("type") or "unknown") == qtype
            ]
            if not recs:
                continue
            metrics = compute_group_metrics(recs, questions_by_id, judges_by_pair, span_index)
            type_rows.append({"question_type": qtype, "system": sys_name, **metrics})

    # 4. Separate abstention summary (all + dev/test)
    abstention_rows: list[dict[str, Any]] = []
    for split_label in ["all", *splits]:
        for sys_name in systems:
            recs = [
                rec
                for (qid, s), rec in clean_by_pair.items()
                if s == sys_name
                and str(questions_by_id.get(qid, {}).get("type") or rec.get("type") or "unknown") == "unanswerable"
                and (
                    split_label == "all"
                    or str(questions_by_id.get(qid, {}).get("split") or rec.get("split") or "unknown") == split_label
                )
            ]
            if not recs:
                continue
            metrics = compute_group_metrics(recs, questions_by_id, judges_by_pair, span_index)
            abstention_rows.append(
                {
                    "split": split_label,
                    "system": sys_name,
                    "n_unanswerable": metrics["n_unanswerable"],
                    "keyword_abstention_rate": metrics["keyword_abstention_rate"],
                    "judge_abstention_pass_rate": metrics["judge_abstention_pass_rate"],
                    "unanswerable_citation_rate": metrics["unanswerable_citation_rate"],
                    "overall": metrics["overall"],
                }
            )

    metric_cols = [
        "n_answers",
        "n_judged",
        "n_answerable",
        "n_evidence_eval",
        "unresolved_naive_spans",
        "correctness",
        "completeness",
        "faithfulness",
        "overall",
        "evidence_precision",
        "evidence_recall",
        "evidence_f1",
        "citation_validity",
        "citation_coverage",
        "valid_citations",
        "total_citations",
        "avg_latency_ms",
        "median_latency_ms",
        "avg_tokens_used",
        "total_tokens_used",
        "avg_provider_tokens_used",
        "total_provider_tokens_used",
        "avg_llm_calls",
        "avg_provider_requests",
        "cache_hits",
        "cache_hit_rate",
        "generation_failure_rate",
        "graph_failure_rate",
        "semantic_fallback_rate",
    ]

    out_dir.mkdir(parents=True, exist_ok=True)
    _write_csv(out_dir / "summary_overall.csv", overall_rows, ["system", *metric_cols])
    _write_csv(out_dir / "summary_by_split.csv", split_rows, ["split", "system", *metric_cols])
    _write_csv(out_dir / "summary_by_type.csv", type_rows, ["question_type", "system", *metric_cols])
    _write_csv(
        out_dir / "abstention_by_system.csv",
        abstention_rows,
        [
            "split",
            "system",
            "n_unanswerable",
            "keyword_abstention_rate",
            "judge_abstention_pass_rate",
            "unanswerable_citation_rate",
            "overall",
        ],
    )

    # SVG Comparison Graphs
    charts_dir = out_dir / "charts"
    charts_dir.mkdir(parents=True, exist_ok=True)
    sys_labels = [r["system"] for r in overall_rows]

    (charts_dir / "scores_comparison.svg").write_text(
        render_grouped_bar_svg(
            "Judge Scores by System (1-10)",
            sys_labels,
            [
                ("Correctness", [r["correctness"] for r in overall_rows], "#2563eb"),
                ("Completeness", [r["completeness"] for r in overall_rows], "#059669"),
                ("Faithfulness", [r["faithfulness"] for r in overall_rows], "#d97706"),
                ("Overall", [r["overall"] for r in overall_rows], "#7c3aed"),
            ],
            max_value=10.0,
            y_label="Score",
        ),
        encoding="utf-8",
    )

    (charts_dir / "evidence_and_citations.svg").write_text(
        render_grouped_bar_svg(
            "Evidence & Citation Metrics by System (0-1)",
            sys_labels,
            [
                ("Evidence Precision", [r["evidence_precision"] for r in overall_rows], "#2563eb"),
                ("Evidence Recall", [r["evidence_recall"] for r in overall_rows], "#059669"),
                ("Evidence F1", [r["evidence_f1"] for r in overall_rows], "#7c3aed"),
                ("Citation Validity", [r["citation_validity"] for r in overall_rows], "#d97706"),
                ("Citation Coverage", [r["citation_coverage"] for r in overall_rows], "#db2777"),
            ],
            max_value=1.0,
            y_label="Rate",
        ),
        encoding="utf-8",
    )

    (charts_dir / "latency_comparison.svg").write_text(
        render_grouped_bar_svg(
            "Latency by System (ms)",
            sys_labels,
            [
                ("Avg Latency (ms)", [r["avg_latency_ms"] for r in overall_rows], "#2563eb"),
                ("Median Latency (ms)", [r["median_latency_ms"] for r in overall_rows], "#059669"),
            ],
            y_label="Milliseconds",
        ),
        encoding="utf-8",
    )

    (charts_dir / "tokens_comparison.svg").write_text(
        render_grouped_bar_svg(
            "Average Token Usage by System",
            sys_labels,
            [
                ("Avg Tokens Used", [r["avg_tokens_used"] for r in overall_rows], "#7c3aed"),
                ("Avg Provider Tokens", [r["avg_provider_tokens_used"] for r in overall_rows], "#d97706"),
            ],
            y_label="Tokens",
        ),
        encoding="utf-8",
    )

    split_lookup = {(r["split"], r["system"]): r["overall"] for r in split_rows}
    (charts_dir / "dev_vs_test_overall.svg").write_text(
        render_grouped_bar_svg(
            "Overall Score: Dev vs Test Split",
            sys_labels,
            [
                ("Dev", [split_lookup.get(("dev", s)) for s in sys_labels], "#2563eb"),
                ("Test", [split_lookup.get(("test", s)) for s in sys_labels], "#059669"),
            ],
            max_value=10.0,
            y_label="Score",
        ),
        encoding="utf-8",
    )

    return {
        "overall": overall_rows,
        "by_split": split_rows,
        "by_type": type_rows,
        "abstention": abstention_rows,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Generate comparative CSV tables and SVG charts from eval results."
    )
    parser.add_argument("--answers", nargs="+", required=True, help="Clean answer JSONL file(s)")
    parser.add_argument("--judges", nargs="+", required=True, help="Judge score JSONL file(s)")
    parser.add_argument("--questions", default="eval/questions.json")
    parser.add_argument("--gold-spans", default=None, help="Optional JSON file mapping repo_id -> symbol spans")
    parser.add_argument("--out-dir", required=True, help="Output directory for CSVs and SVG charts")
    args = parser.parse_args()

    summary = run_analysis(
        answer_paths=[Path(p) for p in args.answers],
        judge_paths=[Path(p) for p in args.judges],
        questions_path=Path(args.questions),
        out_dir=Path(args.out_dir),
        gold_spans_path=Path(args.gold_spans) if args.gold_spans else None,
    )

    print("========== OVERALL SYSTEM SUMMARY ==========")
    for row in summary["overall"]:
        print(
            f"{row['system']}: n={row['n_answers']}, "
            f"overall={_fmt(row['overall'], 2)}, "
            f"ev_f1={_fmt(row['evidence_f1'], 3)}, "
            f"cit_val={_fmt(row['citation_validity'], 3)}, "
            f"cit_cov={_fmt(row['citation_coverage'], 3)}, "
            f"lat_avg={_fmt(row['avg_latency_ms'], 1)}ms, "
            f"lat_med={_fmt(row['median_latency_ms'], 1)}ms, "
            f"tokens={_fmt(row['avg_tokens_used'], 1)}, "
            f"calls={_fmt(row['avg_llm_calls'], 2)}"
        )
    print(f"\nCSVs and SVG charts written to: {args.out_dir}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
