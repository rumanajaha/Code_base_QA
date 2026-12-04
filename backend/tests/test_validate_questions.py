import json
import sys

from backend.scripts import validate_questions


class _FakeCollection:
    def __init__(self, qualified_names):
        self._metadatas = [{"qualified_name": name} for name in qualified_names]

    def count(self):
        return len(self._metadatas)

    def get(self, include=None):
        return {"metadatas": self._metadatas}


class _FakeVectorStore:
    def __init__(self, qualified_names):
        self.collection = _FakeCollection(qualified_names)


def test_validate_questions_passes_and_prints_counts(tmp_path, monkeypatch, capsys):
    questions = [
        {
            "id": "q1",
            "repo_id": "owner__repo",
            "repo_group": "repo",
            "question": "How does foo work?",
            "type": "function_behavior",
            "gold_evidence": ["pkg.mod.foo"],
            "reference_answer": "Foo does X.",
            "split": "dev",
        },
        {
            "id": "q2",
            "repo_id": "owner__repo",
            "repo_group": "repo",
            "question": "Does it support GraphQL?",
            "type": "unanswerable",
            "gold_evidence": [],
            "reference_answer": "",
            "split": "test",
        },
    ]
    q_path = tmp_path / "questions.json"
    q_path.write_text(json.dumps(questions), encoding="utf-8")

    monkeypatch.setattr(
        validate_questions,
        "VectorStore",
        lambda repo_id: _FakeVectorStore(["pkg.mod.foo", "pkg.mod.bar"]),
    )
    monkeypatch.setattr(sys, "argv", ["validate_questions", "--questions", str(q_path)])

    rc = validate_questions.main()
    assert rc == 0

    out = capsys.readouterr().out
    assert "By repo: {'owner__repo': 2}" in out
    assert "By type: {'function_behavior': 1, 'unanswerable': 1}" in out
    assert "By split: {'dev': 1, 'test': 1}" in out
    assert "Validation PASSED" in out


def test_validate_questions_rejects_duplicate_ids(tmp_path, monkeypatch, capsys):
    questions = [
        {
            "id": "q1",
            "repo_id": "owner__repo",
            "repo_group": "repo",
            "question": "Q1",
            "type": "function_behavior",
            "gold_evidence": ["pkg.mod.foo"],
            "reference_answer": "Ref 1.",
            "split": "dev",
        },
        {
            "id": "q1",
            "repo_id": "owner__repo",
            "repo_group": "repo",
            "question": "Q2",
            "type": "function_behavior",
            "gold_evidence": ["pkg.mod.foo"],
            "reference_answer": "Ref 2.",
            "split": "test",
        },
    ]
    q_path = tmp_path / "questions.json"
    q_path.write_text(json.dumps(questions), encoding="utf-8")

    monkeypatch.setattr(sys, "argv", ["validate_questions", "--questions", str(q_path)])

    rc = validate_questions.main()
    assert rc == 1
    assert "duplicate id 'q1'" in capsys.readouterr().out


def test_validate_questions_rejects_missing_gold_evidence(tmp_path, monkeypatch, capsys):
    questions = [
        {
            "id": "q1",
            "repo_id": "owner__repo",
            "repo_group": "repo",
            "question": "Q1",
            "type": "function_behavior",
            "gold_evidence": ["pkg.mod.missing"],
            "reference_answer": "Ref 1.",
            "split": "dev",
        }
    ]
    q_path = tmp_path / "questions.json"
    q_path.write_text(json.dumps(questions), encoding="utf-8")

    monkeypatch.setattr(
        validate_questions,
        "VectorStore",
        lambda repo_id: _FakeVectorStore(["pkg.mod.foo"]),
    )
    monkeypatch.setattr(sys, "argv", ["validate_questions", "--questions", str(q_path)])

    rc = validate_questions.main()
    assert rc == 1
    out = capsys.readouterr().out
    assert "evidence not found in owner__repo" in out
    assert "pkg.mod.missing" in out
