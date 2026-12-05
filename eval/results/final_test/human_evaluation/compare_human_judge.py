"""Compare blind human evaluation scores against automated LLM judge scores."""

from __future__ import annotations

import argparse
import csv
import json
import statistics
from pathlib import Path
from typing import Any

CRITERIA = ("correctness", "completeness", "faithfulness")
HERE = Path(__file__).resolve().parent


def _parse_score(raw: str | None, sample_id: str, field: str) -> float | None:
    text = (raw or "").strip()
    if not text:
        return None
    try:
        value = float(text)
    except ValueError as exc:
        raise ValueError(f"Invalid score for {sample_id}.{field}: {raw!r}") from exc
    if not 1.0 <= value <= 10.0:
        raise ValueError(f"Score out of range [1, 10] for {sample_id}.{field}: {value}")
    return value


def load_human_scores(csv_path: Path) -> dict[str, dict[str, Any]]:
    """Load entered human scores from CSV, skipping blank/unfilled rows."""
    entered: dict[str, dict[str, Any]] = {}
    with csv_path.open(encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            sample_id = (row.get("sample_id") or "").strip()
            if not sample_id:
                continue
            parsed = {
                field: _parse_score(row.get(field), sample_id, field)
                for field in CRITERIA
            }
            if all(v is None for v in parsed.values()):
                continue
            if any(v is None for v in parsed.values()):
                raise ValueError(
                    f"Partial scores entered for {sample_id}: fill all three criteria or leave all blank."
                )
            overall = round(sum(parsed[f] for f in CRITERIA) / len(CRITERIA), 2)
            entered[sample_id] = {
                **parsed,
                "overall": overall,
                "reasoning": (row.get("reasoning") or "").strip(),
            }
    return entered


def compare_scores(scores_csv: Path, key_json: Path) -> dict[str, Any]:
    """Compare human scores in scores_csv against automated judge scores in key_json."""
    key_data = json.loads(key_json.read_text(encoding="utf-8-sig"))
    key_by_id = {entry["sample_id"]: entry for entry in key_data.get("samples", [])}
    human_by_id = load_human_scores(scores_csv)

    paired: list[dict[str, Any]] = []
    for sample_id, entry in key_by_id.items():
        human = human_by_id.get(sample_id)
        if human is None:
            continue
        auto = entry["automated_scores"]
        paired.append(
            {
                "sample_id": sample_id,
                "question_id": entry["question_id"],
                "repo_id": entry["repo_id"],
                "question_type": entry.get("question_type"),
                "system": entry["system"],
                "human": human,
                "automated": auto,
                "overall_abs_error": round(abs(human["overall"] - float(auto["overall"])), 4),
            }
        )

    if not paired:
        return {
            "n_total_key": len(key_by_id),
            "n_scored": 0,
            "samples": [],
        }

    human_overalls = [p["human"]["overall"] for p in paired]
    auto_overalls = [float(p["automated"]["overall"]) for p in paired]
    overall_abs_errors = [abs(h - a) for h, a in zip(human_overalls, auto_overalls)]

    criterion_stats: dict[str, dict[str, float]] = {}
    for field in CRITERIA:
        h_vals = [float(p["human"][field]) for p in paired]
        a_vals = [float(p["automated"][field]) for p in paired]
        diffs = [h - a for h, a in zip(h_vals, a_vals)]
        abs_diffs = [abs(d) for d in diffs]
        n = len(paired)
        criterion_stats[field] = {
            "human_mean": round(statistics.mean(h_vals), 3),
            "automated_mean": round(statistics.mean(a_vals), 3),
            "mae": round(statistics.mean(abs_diffs), 3),
            "bias_human_minus_auto": round(statistics.mean(diffs), 3),
            "exact_agreement_pct": round(100.0 * sum(1 for d in abs_diffs if d == 0.0) / n, 2),
            "within_1_pct": round(100.0 * sum(1 for d in abs_diffs if d <= 1.0) / n, 2),
            "within_2_pct": round(100.0 * sum(1 for d in abs_diffs if d <= 2.0) / n, 2),
        }

    n = len(paired)
    by_system: dict[str, dict[str, float]] = {}
    for sys_id in sorted({p["system"] for p in paired}):
        sys_rows = [p for p in paired if p["system"] == sys_id]
        by_system[sys_id] = {
            "n": len(sys_rows),
            "human_overall_mean": round(
                statistics.mean(r["human"]["overall"] for r in sys_rows), 3
            ),
            "automated_overall_mean": round(
                statistics.mean(float(r["automated"]["overall"]) for r in sys_rows), 3
            ),
            "overall_mae": round(
                statistics.mean(r["overall_abs_error"] for r in sys_rows), 3
            ),
        }

    return {
        "n_total_key": len(key_by_id),
        "n_scored": n,
        "human_overall_mean": round(statistics.mean(human_overalls), 3),
        "human_overall_std": round(statistics.stdev(human_overalls), 3) if n > 1 else 0.0,
        "automated_overall_mean": round(statistics.mean(auto_overalls), 3),
        "automated_overall_std": round(statistics.stdev(auto_overalls), 3) if n > 1 else 0.0,
        "overall_mae": round(statistics.mean(overall_abs_errors), 3),
        "overall_within_1_pct": round(
            100.0 * sum(1 for e in overall_abs_errors if e <= 1.0) / n, 2
        ),
        "overall_within_2_pct": round(
            100.0 * sum(1 for e in overall_abs_errors if e <= 2.0) / n, 2
        ),
        "per_criterion": criterion_stats,
        "by_system": by_system,
        "samples": paired,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Compare entered human scores against automated LLM judge scores."
    )
    parser.add_argument(
        "--scores",
        default=str(HERE / "human_evaluation_scores.csv"),
        help="CSV file containing human scores",
    )
    parser.add_argument(
        "--key",
        default=str(HERE / "human_evaluation_key.json"),
        help="Blinding key JSON mapping sample_id to system and automated scores",
    )
    parser.add_argument(
        "--out",
        default=None,
        help="Optional path to write JSON comparison summary",
    )
    args = parser.parse_args()

    try:
        report = compare_scores(Path(args.scores), Path(args.key))
    except ValueError as exc:
        print(f"Error: {exc}")
        return 1

    if report["n_scored"] == 0:
        print(
            f"No human scores entered yet in {args.scores}. "
            "Fill in correctness, completeness, and faithfulness (1-10) for at least one sample and rerun."
        )
        return 1

    print(f"Scored samples: {report['n_scored']}/{report['n_total_key']}")
    print(
        f"Human overall mean:     {report['human_overall_mean']:.2f} "
        f"(std {report['human_overall_std']:.2f})"
    )
    print(
        f"Automated overall mean: {report['automated_overall_mean']:.2f} "
        f"(std {report['automated_overall_std']:.2f})"
    )
    print(
        f"Overall MAE: {report['overall_mae']:.3f} | "
        f"Within 1 pt: {report['overall_within_1_pct']:.1f}% | "
        f"Within 2 pts: {report['overall_within_2_pct']:.1f}%"
    )

    print("\nPer-Criterion Agreement:")
    for field in CRITERIA:
        c = report["per_criterion"][field]
        print(
            f"  {field:13s} | human={c['human_mean']:.2f} auto={c['automated_mean']:.2f} | "
            f"MAE={c['mae']:.3f} | exact={c['exact_agreement_pct']:.1f}% | "
            f"<=1={c['within_1_pct']:.1f}% | <=2={c['within_2_pct']:.1f}%"
        )

    print("\nPer-System Mean Overall:")
    for sys_id, stats in report["by_system"].items():
        print(
            f"  {sys_id} (n={stats['n']}): human={stats['human_overall_mean']:.2f}, "
            f"auto={stats['automated_overall_mean']:.2f}, MAE={stats['overall_mae']:.3f}"
        )

    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"\nComparison JSON saved to: {out_path}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
