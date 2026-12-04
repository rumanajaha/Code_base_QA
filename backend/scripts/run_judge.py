
"""Run LLM judge over saved evaluation answers."""

from datetime import datetime, timezone
import argparse
import hashlib
import json
import random
import subprocess
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import settings
from app.generation import llm_client
from eval.judge import RUBRIC_PATH, judge_answer


def _is_judge_output_file(path: Path) -> bool:
    """Return True if a JSONL filename matches a prior judge-output artifact."""
    name = path.name.lower()
    return name.startswith("judge_") or "judge_scores" in name or name.endswith("_judged.jsonl")


def _is_judge_record(record: dict) -> bool:
    """Return True if a parsed JSONL row looks like a judge score rather than an answer."""
    if "judge_model" in record:
        return True
    return (
        "overall" in record
        and "correctness" in record
        and "answer" not in record
        and "text" not in record
    )


def _is_failed_generation(record: dict) -> bool:
    """Return True if an answer record represents a failed or empty generation."""
    if record.get("error"):
        return True
    candidate = record.get("answer", record.get("text", ""))
    return not isinstance(candidate, str) or not candidate.strip()


def collect_answer_files(results: Path, output: Path) -> list[Path]:
    if results.is_file():
        resolved = results.resolve()
        if resolved == output.resolve() or _is_judge_output_file(resolved):
            return []
        return [resolved]

    if results.is_dir():
        output_resolved = output.resolve()
        return sorted(
            path.resolve()
            for path in results.rglob("*.jsonl")
            if path.resolve() != output_resolved and not _is_judge_output_file(path)
        )

    return []


def read_jsonl(path: Path):
    with path.open(encoding="utf-8-sig") as file:
        for line_number, line in enumerate(file, 1):
            if not line.strip():
                continue
            try:
                yield json.loads(line)
            except json.JSONDecodeError:
                print(f"Skipping malformed JSON: {path}:{line_number}")


def load_questions(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8-sig"))
    if not isinstance(data, list):
        raise ValueError("Questions file must contain a JSON list")
    return {str(item["id"]): item for item in data}


def answer_identity(answer: dict) -> str:
    raw = json.dumps(answer, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _content_dedup_key(answer: dict, question_id: str, system: str) -> tuple[str, str, str]:
    candidate = answer.get("answer", answer.get("text", ""))
    text_hash = hashlib.sha256(str(candidate).strip().encode("utf-8")).hexdigest()
    return (question_id, system, text_hash)


def _git_commit() -> str | None:
    try:
        return subprocess.run(
            ["git", "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
    except (subprocess.CalledProcessError, FileNotFoundError):
        return None


def estimate_tokens(text: str) -> int:
    """Approximate token count; this is not provider-reported usage."""
    return max(1, len(text) // 4)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--results", required=True)
    parser.add_argument("--questions", default="eval/questions.json")
    parser.add_argument("--repeat", type=int, default=1)
    parser.add_argument("--out", required=True)
    parser.add_argument("--no-cache", action="store_true")
    args = parser.parse_args()

    if args.repeat < 1:
        parser.error("--repeat must be at least 1")

    questions = load_questions(Path(args.questions))
    output = Path(args.out)
    answer_files = collect_answer_files(Path(args.results), output)

    if not answer_files:
        parser.error("No JSONL answer files found")

    jobs = []
    seen_answers: set[tuple[str, str, str]] = set()
    skipped_failed = 0
    skipped_judge_records = 0
    skipped_duplicates = 0

    for file_path in answer_files:
        for answer in read_jsonl(file_path):
            if not isinstance(answer, dict):
                print(f"Skipping non-object answer in {file_path}")
                continue

            if _is_judge_record(answer):
                skipped_judge_records += 1
                continue

            if _is_failed_generation(answer):
                skipped_failed += 1
                continue

            question_id = str(
                answer.get("question_id", answer.get("id", ""))
            )
            question = questions.get(question_id)

            if question is None:
                print(f"Skipping unknown question: {question_id}")
                continue

            system_name = str(answer.get("system", "unknown"))
            dedup_key = _content_dedup_key(answer, question_id, system_name)
            if dedup_key in seen_answers:
                skipped_duplicates += 1
                continue
            seen_answers.add(dedup_key)

            source = str(file_path.resolve())
            identity = answer_identity(answer)

            for repeat_index in range(1, args.repeat + 1):
                jobs.append(
                    (answer, question, source, identity, repeat_index)
                )

    output.parent.mkdir(parents=True, exist_ok=True)

    completed_identities = set()
    completed_content = set()

    if output.exists():
        for record in read_jsonl(output):
            if not isinstance(record, dict):
                continue

            if record.get("error") or record.get("overall") is None:
                continue

            repeat_val = int(record.get("repeat", 1))
            completed_identities.add(
                (
                    record.get("answer_id"),
                    str(record.get("question_id")),
                    str(record.get("system")),
                    repeat_val,
                )
            )
            if record.get("content_hash"):
                completed_content.add(
                    (
                        str(record.get("question_id")),
                        str(record.get("system")),
                        record.get("content_hash"),
                        repeat_val,
                    )
                )

    pending = []

    for answer, question, source, identity, repeat_index in jobs:
        qid = str(question["id"])
        sys_name = str(answer.get("system", "unknown"))
        content_hash = _content_dedup_key(answer, qid, sys_name)[2]
        id_key = (identity, qid, sys_name, repeat_index)
        content_key = (qid, sys_name, content_hash, repeat_index)

        if id_key not in completed_identities and content_key not in completed_content:
            pending.append(
                (answer, question, source, identity, repeat_index)
            )

    random.Random(42).shuffle(pending)

    cache_enabled = not args.no_cache and bool(settings.LLM_CACHE_ENABLED)
    judge_meta_path = output.parent / "judge_metadata.json"
    judge_meta = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "code_commit": _git_commit(),
        "judge_model": settings.LLM_JUDGE_MODEL,
        "llm_provider": settings.LLM_PROVIDER,
        "cache_enabled": cache_enabled,
        "repeat": args.repeat,
        "results_source": str(args.results),
        "answer_files": [str(p) for p in answer_files],
        "skipped_failed_answers": skipped_failed,
        "skipped_judge_records": skipped_judge_records,
        "skipped_duplicate_answers": skipped_duplicates,
    }
    judge_meta_path.write_text(
        json.dumps(judge_meta, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    total = len(pending)
    estimated_tokens = 0
    rubric_text = (
        RUBRIC_PATH.read_text(encoding="utf-8-sig")
        if RUBRIC_PATH.exists()
        else ""
    )

    with llm_client.cache_mode(cache_enabled), output.open("a", encoding="utf-8") as file:
        for index, (
            answer,
            question,
            source,
            identity,
            repeat_index,
        ) in enumerate(pending, 1):

            candidate = answer.get("answer", answer.get("text", ""))
            if not isinstance(candidate, str):
                candidate = str(candidate)

            question_text = question.get("question", "")
            reference = question.get("reference_answer", "")
            qid = str(question["id"])
            sys_name = str(answer.get("system", "unknown"))
            content_hash = _content_dedup_key(answer, qid, sys_name)[2]

            prompt_text = (
                f"{rubric_text}\n\n"
                f"QUESTION:\n{question_text}\n\n"
                f"REFERENCE ANSWER:\n{reference}\n\n"
                f"CANDIDATE ANSWER:\n{candidate}"
            )

            job_tokens = estimate_tokens(prompt_text)
            estimated_tokens += job_tokens

            try:
                result = judge_answer(
                    question=question_text,
                    reference=reference,
                    candidate=candidate,
                    use_cache=cache_enabled and repeat_index == 1,
                )
            except Exception as exc:
                result = {
                    "correctness": None,
                    "completeness": None,
                    "faithfulness": None,
                    "overall": None,
                    "reason": "Judge execution failed.",
                    "error": str(exc),
                }

            record = {
                "question_id": qid,
                "system": sys_name,
                "repeat": repeat_index,
                "source_file": source,
                "answer_id": identity,
                "content_hash": content_hash,
                "correctness": result.get("correctness"),
                "completeness": result.get("completeness"),
                "faithfulness": result.get("faithfulness"),
                "overall": result.get("overall"),
                "reason": result.get("reason"),
                "judge_model": settings.LLM_JUDGE_MODEL,
                "estimated_input_tokens": job_tokens,
            }

            if "error" in result:
                record["error"] = result["error"]

            file.write(json.dumps(record, ensure_ascii=False) + "\n")
            file.flush()

            status = (
                "ERROR"
                if record["overall"] is None
                else f"Overall: {record['overall']}"
            )

            print(
                f"[{index}/{total}] "
                f"{record['question_id']} | "
                f"{record['system']} | "
                f"Repeat {repeat_index} | "
                f"{status} | "
                f"Estimated input tokens: {estimated_tokens}"
            )

    print(
        f"Finished. Results saved to {output} "
        f"(skipped failed={skipped_failed}, duplicates={skipped_duplicates}, prior_judge_records={skipped_judge_records})"
    )


if __name__ == "__main__":
    main()
