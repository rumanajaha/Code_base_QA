
"""Summarize LLM judge evaluation scores."""

import argparse
import json
import statistics
from collections import defaultdict
from pathlib import Path


SCORE_FIELDS = (
    "correctness",
    "completeness",
    "faithfulness",
    "overall",
)


def read_records(path: Path) -> list[dict]:
    records = []
    with path.open(encoding="utf-8-sig") as file:
        for line in file:
            if line.strip():
                records.append(json.loads(line))
    return records


def is_valid_score(record: dict) -> bool:
    return (
        not record.get("error")
        and all(
            isinstance(record.get(key), (int, float))
            and not isinstance(record.get(key), bool)
            for key in SCORE_FIELDS
        )
    )


def summarize(records: list[dict], label: str):
    valid = [record for record in records if is_valid_score(record)]

    print(f"\n{label} (n={len(valid)})")

    if not valid:
        print("  No valid scores.")
        return

    for field in SCORE_FIELDS:
        values = [record[field] for record in valid]
        deviation = statistics.stdev(values) if len(values) > 1 else 0.0
        print(
            f"  {field}: mean={statistics.mean(values):.2f}, "
            f"std={deviation:.2f}"
        )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--results", required=True)
    parser.add_argument("--questions", default="eval/questions.json")
    parser.add_argument("--repeat", type=int, default=1)
    args = parser.parse_args()

    records = read_records(Path(args.results))
    questions = json.loads(
        Path(args.questions).read_text(encoding="utf-8-sig")
    )
    question_types = {
        str(item["id"]): item.get("type", "unknown")
        for item in questions
    }

    by_system = defaultdict(list)
    by_type = defaultdict(list)

    for record in records:
        by_system[record.get("system", "unknown")].append(record)
        question_id = str(record.get("question_id", ""))
        by_type[question_types.get(question_id, "unknown")].append(record)

    print("\n========== SCORES BY SYSTEM ==========")
    for name, group in sorted(by_system.items()):
        summarize(group, name)

    print("\n========== SCORES BY QUESTION TYPE ==========")
    for name, group in sorted(by_type.items()):
        summarize(group, name)

    if args.repeat > 1:
        grouped = defaultdict(list)

        for record in records:
            if is_valid_score(record):
                key = (
                    record.get("source_file"),
                    record.get("answer_id"),
                    record.get("question_id"),
                    record.get("system"),
                )
                grouped[key].append(record["overall"])

        differences = [
            abs(values[i] - values[j])
            for values in grouped.values()
            for i in range(len(values))
            for j in range(i + 1, len(values))
        ]

        if differences:
            print(
                "\nMean absolute difference between repeats: "
                f"{statistics.mean(differences):.2f}"
            )
        else:
            print("\nNo repeated score pairs available.")


if __name__ == "__main__":
    main()
