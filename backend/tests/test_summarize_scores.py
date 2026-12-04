import json
import sys

from backend.scripts import summarize_scores


def test_summarize_scores_by_system_type_and_repeats(tmp_path, monkeypatch, capsys):
    questions = [
        {"id": "q1", "type": "function_behavior"},
        {"id": "q2", "type": "code_flow"},
    ]
    records = [
        {
            "question_id": "q1",
            "system": "S0",
            "repeat": 1,
            "source_file": "a.jsonl",
            "answer_id": "id1",
            "correctness": 4,
            "completeness": 4,
            "faithfulness": 4,
            "overall": 4.0,
        },
        {
            "question_id": "q1",
            "system": "S0",
            "repeat": 2,
            "source_file": "a.jsonl",
            "answer_id": "id1",
            "correctness": 6,
            "completeness": 6,
            "faithfulness": 6,
            "overall": 6.0,
        },
        {
            "question_id": "q2",
            "system": "S2",
            "repeat": 1,
            "source_file": "a.jsonl",
            "answer_id": "id2",
            "correctness": 8,
            "completeness": 8,
            "faithfulness": 8,
            "overall": 8.0,
        },
        {
            "question_id": "q2",
            "system": "S2",
            "repeat": 2,
            "source_file": "a.jsonl",
            "answer_id": "id2",
            "correctness": None,
            "completeness": None,
            "faithfulness": None,
            "overall": None,
            "error": "Invalid JSON",
        },
    ]

    q_path = tmp_path / "questions.json"
    r_path = tmp_path / "scores.jsonl"
    q_path.write_text(json.dumps(questions), encoding="utf-8")
    r_path.write_text(
        "\n".join(json.dumps(r) for r in records) + "\n",
        encoding="utf-8",
    )

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "summarize_scores",
            "--results", str(r_path),
            "--questions", str(q_path),
            "--repeat", "2",
        ],
    )

    summarize_scores.main()
    out = capsys.readouterr().out

    assert "S0 (n=2)" in out
    assert "overall: mean=5.00, std=1.41" in out
    assert "S2 (n=1)" in out
    assert "overall: mean=8.00, std=0.00" in out
    assert "function_behavior (n=2)" in out
    assert "code_flow (n=1)" in out
    assert "Mean absolute difference between repeats: 2.00" in out
