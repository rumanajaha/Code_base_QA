
import json

from backend.scripts import run_judge


def test_answer_identity_is_deterministic():
    answer = {"question_id": "q1", "system": "S0", "answer": "Hello"}
    assert run_judge.answer_identity(answer) == run_judge.answer_identity(answer)


def test_answer_identity_changes_with_answer():
    first = {"question_id": "q1", "system": "S0", "answer": "Hello"}
    second = {"question_id": "q1", "system": "S0", "answer": "Different"}
    assert run_judge.answer_identity(first) != run_judge.answer_identity(second)


def test_read_jsonl_skips_malformed_lines(tmp_path, capsys):
    path = tmp_path / "answers.jsonl"
    path.write_text(
        '{"question_id":"q1"}\nnot-json\n{"question_id":"q2"}\n',
        encoding="utf-8",
    )

    records = list(run_judge.read_jsonl(path))

    assert len(records) == 2
    assert records[0]["question_id"] == "q1"
    assert records[1]["question_id"] == "q2"
    assert "Skipping malformed JSON" in capsys.readouterr().out


def test_load_questions_rejects_non_list(tmp_path):
    path = tmp_path / "questions.json"
    path.write_text('{"id":"q1"}', encoding="utf-8")

    try:
        run_judge.load_questions(path)
        assert False, "Expected ValueError"
    except ValueError as exc:
        assert "JSON list" in str(exc)


def test_missing_reference_uses_fallback(tmp_path, monkeypatch):
    captured = {}

    def fake_judge_answer(question, reference, candidate, use_cache=True):
        captured["reference"] = reference
        captured["use_cache"] = use_cache
        return {
            "correctness": 7,
            "completeness": 7,
            "faithfulness": 7,
            "overall": 7.0,
            "reason": "Test",
        }

    monkeypatch.setattr(run_judge, "judge_answer", fake_judge_answer)
    monkeypatch.setattr(run_judge.settings, "LLM_JUDGE_MODEL", "test-model")

    questions = [{"id": "q1", "question": "What is this?"}]
    answers = [{"question_id": "q1", "system": "S0", "answer": "Test answer"}]

    question_path = tmp_path / "questions.json"
    answer_path = tmp_path / "answers.jsonl"
    output_path = tmp_path / "judged.jsonl"

    question_path.write_text(json.dumps(questions), encoding="utf-8")
    answer_path.write_text(
        json.dumps(answers[0]) + "\n",
        encoding="utf-8",
    )

    monkeypatch.setattr(
        "sys.argv",
        [
            "run_judge",
            "--results", str(answer_path),
            "--questions", str(question_path),
            "--out", str(output_path),
        ],
    )

    run_judge.main()

    assert captured["reference"] == ""
    assert captured["use_cache"] is True

    result = json.loads(output_path.read_text(encoding="utf-8").strip())
    assert result["overall"] == 7.0
    assert result["judge_model"] == "test-model"


def test_runner_resume_skips_completed_answer(tmp_path, monkeypatch):
    calls = []

    def fake_judge_answer(question, reference, candidate, use_cache=True):
        calls.append((candidate, use_cache))
        return {
            "correctness": 8,
            "completeness": 8,
            "faithfulness": 8,
            "overall": 8.0,
            "reason": "Test",
        }

    monkeypatch.setattr(run_judge, "judge_answer", fake_judge_answer)
    monkeypatch.setattr(run_judge.settings, "LLM_JUDGE_MODEL", "test-model")

    question_path = tmp_path / "questions.json"
    answer_path = tmp_path / "answers.jsonl"
    output_path = tmp_path / "judged.jsonl"

    question_path.write_text(
        json.dumps([{"id": "q1", "question": "Question", "reference_answer": "Reference"}]),
        encoding="utf-8",
    )
    answer = {"question_id": "q1", "system": "S0", "answer": "Candidate"}
    answer_path.write_text(json.dumps(answer) + "\n", encoding="utf-8")

    import sys

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_judge",
            "--results", str(answer_path),
            "--questions", str(question_path),
            "--out", str(output_path),
        ],
    )

    run_judge.main()
    run_judge.main()

    assert calls == [("Candidate", True)]


def test_runner_distinguishes_different_answer_files(tmp_path, monkeypatch):
    calls = []

    def fake_judge_answer(question, reference, candidate, use_cache=True):
        calls.append((candidate, use_cache))
        return {
            "correctness": 8,
            "completeness": 8,
            "faithfulness": 8,
            "overall": 8.0,
            "reason": "Test",
        }

    monkeypatch.setattr(run_judge, "judge_answer", fake_judge_answer)
    monkeypatch.setattr(run_judge.settings, "LLM_JUDGE_MODEL", "test-model")

    question_path = tmp_path / "questions.json"
    first_path = tmp_path / "first.jsonl"
    second_path = tmp_path / "second.jsonl"
    output_path = tmp_path / "judged.jsonl"

    question_path.write_text(
        json.dumps([{"id": "q1", "question": "Question", "reference_answer": "Reference"}]),
        encoding="utf-8",
    )
    first_path.write_text(
        json.dumps({"question_id": "q1", "system": "S0", "answer": "First"}) + "\n",
        encoding="utf-8",
    )
    second_path.write_text(
        json.dumps({"question_id": "q1", "system": "S0", "answer": "Second"}) + "\n",
        encoding="utf-8",
    )

    import sys

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_judge",
            "--results", str(first_path),
            "--questions", str(question_path),
            "--out", str(output_path),
        ],
    )
    run_judge.main()

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_judge",
            "--results", str(second_path),
            "--questions", str(question_path),
            "--out", str(output_path),
        ],
    )
    run_judge.main()

    assert sorted(calls) == [("First", True), ("Second", True)]
