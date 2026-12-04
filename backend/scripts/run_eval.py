"""Run benchmark questions against the supported QA pipeline systems."""

import argparse
import json
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import get_args

import chromadb

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app import pipeline
from app.config import settings
from app.indexing.vector_store import collection_name
from app.models import QueryRequest
from app.pipeline import run_query


# Editable mapping: system -> (mode, repo_suffix)
SYSTEMS: dict[str, tuple[str, str]] = {
    "S0": ("baseline", ""),
    "S1": ("semantic", "__naive"),
    "S2": ("semantic", ""),
    "S3": ("paper_graph", ""),
    "S4": ("paper_both", ""),
    "S5": ("hybrid", ""),
}


def git_commit() -> str | None:
    """Return the current git commit hash if available."""
    try:
        return subprocess.run(
            ["git", "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
    except (subprocess.CalledProcessError, FileNotFoundError):
        return None


def load_completed(output_path: Path) -> set[tuple[str, str]]:
    """Load (question_id, system) pairs that already succeeded in output_path."""
    completed: set[tuple[str, str]] = set()

    if not output_path.exists():
        return completed

    with output_path.open("r", encoding="utf-8-sig") as file:
        for line in file:
            try:
                record = json.loads(line)
                if record.get("question_id") and record.get("system") and not record.get("error"):
                    completed.add((str(record["question_id"]), str(record["system"])))
            except json.JSONDecodeError:
                continue

    return completed


def serialize_model(value):
    if hasattr(value, "model_dump"):
        return value.model_dump()
    if isinstance(value, dict):
        return value
    return vars(value)


def serialize_retrieved(item) -> dict:
    chunk = getattr(item, "chunk", None)

    return {
        "qualified_name": getattr(chunk, "qualified_name", None),
        "file_path": getattr(chunk, "file_path", None),
        "source": getattr(item, "source", None),
        "score": getattr(item, "score", None),
        "via": getattr(item, "via", None),
        "rank": getattr(item, "rank", None),
    }


def resolve_llm_calls(trace: dict | None) -> int:
    """Extract LLM call count from trace, defaulting to 1 for plain modes."""
    if isinstance(trace, dict) and trace.get("llm_calls") is not None:
        return int(trace["llm_calls"])
    return 1


def get_supported_modes() -> set[str]:
    """Return modes declared in QueryRequest and implemented in pipeline.py."""
    schema_modes = set(get_args(QueryRequest.model_fields["mode"].annotation))
    implemented: set[str] = set()
    for mode in schema_modes:
        if mode == "adaptive":
            continue
        if hasattr(pipeline, f"answer_{mode}"):
            implemented.add(mode)
    return implemented


def _resolve_chroma_path() -> Path:
    chroma_path = Path(settings.CHROMA_PATH)
    if not chroma_path.is_absolute():
        chroma_path = Path.cwd() / chroma_path
    return chroma_path


def validate_required_collections(
    selected_questions: list[dict],
    selected_systems: list[str],
) -> list[str]:
    """Verify all required ChromaDB collections exist and are non-empty (read-only)."""
    required: list[tuple[str, str, str]] = []
    seen: set[tuple[str, str, str]] = set()

    for question in selected_questions:
        base_repo_id = question["repo_id"]
        for system in selected_systems:
            mode, repo_suffix = SYSTEMS[system]
            if mode == "baseline":
                continue
            target_repo_id = f"{base_repo_id}{repo_suffix}"
            col_name = collection_name(target_repo_id)
            key = (system, target_repo_id, col_name)
            if key not in seen:
                seen.add(key)
                required.append(key)

    if not required:
        return []

    chroma_path = _resolve_chroma_path()
    if not chroma_path.exists():
        return [
            f"Missing ChromaDB collection for system '{system}', "
            f"repository '{repo_id}', collection '{col_name}' "
            f"(ChromaDB path does not exist: {chroma_path})"
            for system, repo_id, col_name in required
        ]

    client = chromadb.PersistentClient(path=str(chroma_path))
    existing = {col.name: col for col in client.list_collections()}

    errors: list[str] = []
    for system, repo_id, col_name in required:
        col = existing.get(col_name)
        if col is None:
            errors.append(
                f"Missing ChromaDB collection for system '{system}', "
                f"repository '{repo_id}', collection '{col_name}'"
            )
        elif col.count() == 0:
            errors.append(
                f"Empty ChromaDB collection (0 chunks) for system '{system}', "
                f"repository '{repo_id}', collection '{col_name}'"
            )

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Codebase QA benchmark evaluations.")
    parser.add_argument("--questions", default="eval/questions.json")
    parser.add_argument("--split", choices=["dev", "test", "all"], default="all")
    parser.add_argument("--systems", default="S0,S1,S2,S5")
    parser.add_argument("--out", default="eval/results/run/answers.jsonl")
    args = parser.parse_args()

    try:
        questions = json.loads(
            Path(args.questions).read_text(encoding="utf-8-sig")
        )
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Could not load questions: {exc}")
        return 1

    if not isinstance(questions, list):
        print("Questions file must contain a JSON list.")
        return 1

    selected_systems = [item.strip() for item in args.systems.split(",") if item.strip()]
    unknown = set(selected_systems) - SYSTEMS.keys()

    if not selected_systems or unknown:
        print(f"Invalid systems: {sorted(unknown) or selected_systems}")
        print(f"Supported systems: {', '.join(SYSTEMS)}")
        return 1

    supported_modes = get_supported_modes()
    unsupported_systems = [
        (system, SYSTEMS[system][0])
        for system in selected_systems
        if SYSTEMS[system][0] not in supported_modes
    ]
    if unsupported_systems:
        for system, mode in unsupported_systems:
            print(
                f"Unsupported mode '{mode}' for system '{system}'. "
                f"Currently supported modes: {', '.join(sorted(supported_modes))}"
            )
        return 1

    selected_questions = [
        question for question in questions
        if args.split == "all" or question.get("split") == args.split
    ]

    if not selected_questions:
        print(f"No questions found for split '{args.split}'.")
        return 1

    collection_errors = validate_required_collections(
        selected_questions, selected_systems
    )
    if collection_errors:
        for error in collection_errors:
            print(error)
        return 1

    output_path = Path(args.out)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    completed = load_completed(output_path)
    commit = git_commit()
    total = len(selected_questions) * len(selected_systems)
    processed = 0
    total_tokens = 0

    print(f"Questions: {len(selected_questions)}")
    print(f"Systems: {', '.join(selected_systems)}")
    print(f"Output: {output_path}")
    print(f"Already completed: {len(completed)}")
    print("-" * 45)

    with output_path.open("a", encoding="utf-8") as output:
        for question in selected_questions:
            for system in selected_systems:
                question_id = str(question["id"])
                pair = (question_id, system)

                if pair in completed:
                    processed += 1
                    print(f"[{processed}/{total}] Skipping {question_id} / {system}")
                    continue

                mode, repo_suffix = SYSTEMS[system]
                target_repo_id = f"{question['repo_id']}{repo_suffix}"
                started = time.perf_counter()

                record = {
                    "question_id": question_id,
                    "repo_id": target_repo_id,
                    "base_repo_id": question["repo_id"],
                    "repo_group": question.get("repo_group"),
                    "question": question["question"],
                    "type": question.get("type"),
                    "split": question.get("split"),
                    "system": system,
                    "mode": mode,
                    "answer": "",
                    "citations": [],
                    "retrieved": [],
                    "retrieved_qualified_names": [],
                    "tokens_used": 0,
                    "llm_calls": 0,
                    "latency_ms": 0,
                    "trace": None,
                    "timestamp": datetime.now(timezone.utc).isoformat(),
                    "git_commit": commit,
                    "error": None,
                }

                try:
                    result = run_query(
                        QueryRequest(
                            repo_id=target_repo_id,
                            question=question["question"],
                            mode=mode,
                        )
                    )

                    retrieved = [
                        serialize_retrieved(item)
                        for item in (getattr(result, "retrieved", None) or [])
                    ]
                    citations = [
                        serialize_model(item)
                        for item in (getattr(result, "citations", None) or [])
                    ]
                    trace = getattr(result, "trace", None)
                    result_latency = getattr(result, "latency_ms", None)
                    tokens_used = getattr(result, "tokens_used", 0) or 0

                    record.update({
                        "answer": getattr(result, "text", "") or "",
                        "citations": citations,
                        "retrieved": retrieved,
                        "retrieved_qualified_names": [
                            item["qualified_name"]
                            for item in retrieved
                            if item["qualified_name"]
                        ],
                        "tokens_used": tokens_used,
                        "llm_calls": resolve_llm_calls(trace),
                        "latency_ms": (
                            result_latency
                            if result_latency is not None
                            else round((time.perf_counter() - started) * 1000, 2)
                        ),
                        "trace": trace,
                    })

                    total_tokens += record["tokens_used"]
                    print(
                        f"[{processed + 1}/{total}] "
                        f"{question_id} / {system} completed "
                        f"({record['tokens_used']} tokens, total: {total_tokens})"
                    )

                except Exception as exc:
                    record["error"] = f"{type(exc).__name__}: {exc}"
                    record["latency_ms"] = round(
                        (time.perf_counter() - started) * 1000, 2
                    )
                    print(
                        f"[{processed + 1}/{total}] "
                        f"{question_id} / {system} FAILED: {exc}"
                    )

                output.write(json.dumps(record, ensure_ascii=False) + "\n")
                output.flush()
                if not record["error"]:
                    completed.add(pair)
                processed += 1

    print("-" * 45)
    print(f"Finished. Processed: {processed}/{total}")
    print(f"Tokens used in this run: {total_tokens}")
    print(f"Results saved to: {output_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
