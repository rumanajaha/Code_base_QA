"""Validate benchmark questions and their evidence against ChromaDB."""

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.indexing.vector_store import VectorStore

REQUIRED_FIELDS = {
    "id", "repo_id", "repo_group", "question",
    "type", "gold_evidence", "reference_answer", "split",
}


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--questions", default="eval/questions.json")
    args = parser.parse_args()

    path = Path(args.questions)

    try:
        questions = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, json.JSONDecodeError) as exc:
        print(f"Cannot load questions: {exc}")
        return 1

    if not isinstance(questions, list) or not questions:
        print("Questions file must contain a non-empty JSON list.")
        return 1

    errors: list[str] = []
    seen_ids: set[str] = set()
    repo_entries: dict[str, list[tuple[str, list[str]]]] = {}
    repo_counts: Counter[str] = Counter()
    type_counts: Counter[str] = Counter()
    split_counts: Counter[str] = Counter()

    for index, question in enumerate(questions):
        location = f"Question #{index + 1}"

        if not isinstance(question, dict):
            errors.append(f"{location}: must be a JSON object")
            continue

        missing = REQUIRED_FIELDS - question.keys()
        if missing:
            errors.append(f"{location}: missing fields {sorted(missing)}")
            continue

        question_id = question["id"]
        if not isinstance(question_id, str) or not question_id.strip():
            errors.append(f"{location}: id must be a non-empty string")
        elif question_id in seen_ids:
            errors.append(f"{location}: duplicate id '{question_id}'")
        else:
            seen_ids.add(question_id)

        for field in ("repo_id", "repo_group", "question", "type"):
            if not isinstance(question[field], str) or not question[field].strip():
                errors.append(f"{location}: '{field}' must be a non-empty string")

        is_unanswerable = question.get("type") == "unanswerable"
        ref = question["reference_answer"]
        if not isinstance(ref, str) or (not is_unanswerable and not ref.strip()):
            errors.append(f"{location}: 'reference_answer' must be a non-empty string")

        if question["split"] not in ("dev", "test"):
            errors.append(f"{location}: split must be 'dev' or 'test'")

        evidence = question["gold_evidence"]
        if (
            not isinstance(evidence, list)
            or (not is_unanswerable and not evidence)
            or not all(isinstance(item, str) and item.strip() for item in evidence)
        ):
            errors.append(f"{location}: gold_evidence must be a non-empty list of strings")
        elif len(evidence) != len(set(evidence)):
            errors.append(f"{location}: gold_evidence contains duplicates")

        if isinstance(question["repo_id"], str) and question["repo_id"].strip():
            repo_entries.setdefault(question["repo_id"], []).append((location, evidence if isinstance(evidence, list) else []))
            repo_counts[question["repo_id"]] += 1

        if isinstance(question["type"], str) and question["type"].strip():
            type_counts[question["type"]] += 1
        if isinstance(question["split"], str):
            split_counts[question["split"]] += 1

    if errors:
        print("\nSchema validation errors:")
        for error in errors:
            print(f"  - {error}")
        return 1

    for repo_id, entries in repo_entries.items():
        try:
            store = VectorStore(repo_id)
            if store.collection.count() == 0:
                errors.append(f"Repository '{repo_id}' has 0 indexed chunks in ChromaDB")
                continue

            metadata = store.collection.get(include=["metadatas"]).get("metadatas") or []
            available = {
                item.get("qualified_name")
                for item in metadata
                if item and item.get("qualified_name")
            }
            print(f"\nRepository: {repo_id}")
            print(f"Indexed chunks: {len(available)}")

            for location, evidence in entries:
                missing = set(evidence) - available
                if missing:
                    errors.append(
                        f"{location}: evidence not found in {repo_id}: {sorted(missing)}"
                    )

        except Exception as exc:
            errors.append(f"Could not inspect repository '{repo_id}': {exc}")

    print("\n========== BENCHMARK SUMMARY ==========")
    print(f"Total questions: {len(questions)}")
    print(f"Repositories: {len(repo_entries)}")
    print(f"By repo: {dict(repo_counts)}")
    print(f"By type: {dict(type_counts)}")
    print(f"By split: {dict(split_counts)}")

    if errors:
        print("\nValidation FAILED:")
        for error in errors:
            print(f"  - {error}")
        return 1

    print("\nValidation PASSED. All evidence exists in ChromaDB.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
