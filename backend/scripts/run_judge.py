
"""Run LLM judge over saved evaluation answers."""

import argparse
import hashlib
import json
import random
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import settings
from eval.judge import RUBRIC_PATH, judge_answer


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


def collect_answer_files(results: Path, output: Path) -> list[Path]:
    if results.is_file():
        return [results.resolve()]

    if results.is_dir():
        output_resolved = output.resolve()
        return sorted(
            path.resolve()
            for path in results.rglob("*.jsonl")
            if path.resolve() != output_resolved
        )

    return []


def answer_identity(answer: dict) -> str:
    raw = json.dumps(answer, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def estimate_tokens(text: str) -> int:
    """Approximate token count; this is not provider-reported usage."""
    return max(1, len(text) // 4)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--results", required=True)
    parser.add_argument("--questions", default="eval/questions.json")
    parser.add_argument("--repeat", type=int, default=1)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()

    if args.repeat < 1:
        parser.error("--repeat must be at least 1")

    questions = load_questions(Path(args.questions))
    output = Path(args.out)
    answer_files = collect_answer_files(Path(args.results), output)

    if not answer_files:
        parser.error("No JSONL answer files found")

    jobs = []

    for file_path in answer_files:
        for answer in read_jsonl(file_path):
            if not isinstance(answer, dict):
                print(f"Skipping non-object answer in {file_path}")
                continue

            question_id = str(
                answer.get("question_id", answer.get("id", ""))
            )
            question = questions.get(question_id)

            if question is None:
                print(f"Skipping unknown question: {question_id}")
                continue

            source = str(file_path.resolve())
            identity = answer_identity(answer)

            for repeat_index in range(1, args.repeat + 1):
                jobs.append(
                    (answer, question, source, identity, repeat_index)
                )

    output.parent.mkdir(parents=True, exist_ok=True)

    completed = set()

    if output.exists():
        for record in read_jsonl(output):
            if not isinstance(record, dict):
                continue

            if record.get("error") or record.get("overall") is None:
                continue

            completed.add(
                (
                    record.get("source_file"),
                    record.get("answer_id"),
                    str(record.get("question_id")),
                    str(record.get("system")),
                    int(record.get("repeat", 1)),
                )
            )

    pending = []

    for answer, question, source, identity, repeat_index in jobs:
        key = (
            source,
            identity,
            str(question["id"]),
            str(answer.get("system", "unknown")),
            repeat_index,
        )

        if key not in completed:
            pending.append(
                (answer, question, source, identity, repeat_index)
            )

    random.Random(42).shuffle(pending)

    total = len(pending)
    estimated_tokens = 0
    rubric_text = (
        RUBRIC_PATH.read_text(encoding="utf-8-sig")
        if RUBRIC_PATH.exists()
        else ""
    )

    with output.open("a", encoding="utf-8") as file:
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
                    use_cache=repeat_index == 1,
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
                "question_id": str(question["id"]),
                "system": str(answer.get("system", "unknown")),
                "repeat": repeat_index,
                "source_file": source,
                "answer_id": identity,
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

    print(f"Finished. Results saved to {output}")


if __name__ == "__main__":
    main()
