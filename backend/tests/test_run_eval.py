import json
import sys
from types import SimpleNamespace

import chromadb

from app.indexing.vector_store import collection_name
from backend.scripts import run_eval


def _fake_answer(
    text="Answer text",
    tokens=40,
    latency=12,
    trace=None,
    qname="pkg.mod.fn",
    source="semantic",
    valid_citation=True,
):
    chunk = SimpleNamespace(qualified_name=qname, file_path="pkg/mod.py")
    retrieved = [
        SimpleNamespace(
            chunk=chunk,
            source=source,
            score=0.9,
            via=None,
            rank=1,
        )
    ]
    citations = [
        SimpleNamespace(
            file_path="pkg/mod.py",
            start_line=1,
            end_line=10,
            valid=valid_citation,
        )
    ]
    return SimpleNamespace(
        text=text,
        tokens_used=tokens,
        latency_ms=latency,
        trace=trace,
        retrieved=retrieved,
        citations=citations,
    )


def _write_questions(path, questions=None):
    if questions is None:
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
                "question": "How does bar work?",
                "type": "code_flow",
                "gold_evidence": ["pkg.mod.bar"],
                "reference_answer": "Bar calls baz.",
                "split": "test",
            },
        ]
    path.write_text(json.dumps(questions), encoding="utf-8")


def _setup_chroma(monkeypatch, tmp_path, populated_repos=(), empty_repos=()):
    chroma_dir = tmp_path / "chroma"
    chroma_dir.mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(path=str(chroma_dir))

    for repo_id in populated_repos:
        col = client.get_or_create_collection(collection_name(repo_id))
        col.add(
            ids=["id1"],
            documents=["def foo(): pass"],
            embeddings=[[1.0, 0.0, 0.0]],
            metadatas=[{"qualified_name": "pkg.mod.foo"}],
        )

    for repo_id in empty_repos:
        client.get_or_create_collection(collection_name(repo_id))

    monkeypatch.setattr(run_eval.settings, "CHROMA_PATH", str(chroma_dir))
    return chroma_dir, client


def test_run_eval_applies_repo_suffix_and_split(tmp_path, monkeypatch, capsys):
    _setup_chroma(
        monkeypatch,
        tmp_path,
        populated_repos=("owner__repo", "owner__repo__naive"),
    )
    calls = []

    def fake_run_query(req):
        calls.append((req.repo_id, req.mode, req.question))
        return _fake_answer(tokens=25)

    monkeypatch.setattr(run_eval, "run_query", fake_run_query)
    monkeypatch.setattr(run_eval, "git_commit", lambda: "abc123")

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--split", "dev",
            "--systems", "S0,S1,S2",
            "--out", str(out_path),
        ],
    )

    rc = run_eval.main()
    assert rc == 0

    assert calls == [
        ("owner__repo", "baseline", "How does foo work?"),
        ("owner__repo__naive", "semantic", "How does foo work?"),
        ("owner__repo", "semantic", "How does foo work?"),
    ]

    records = [
        json.loads(line)
        for line in out_path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
    assert len(records) == 3
    assert [r["system"] for r in records] == ["S0", "S1", "S2"]
    assert records[1]["repo_id"] == "owner__repo__naive"
    assert records[0]["llm_calls"] == 1
    assert records[0]["citations"][0]["valid"] is True
    assert records[0]["retrieved"][0]["source"] == "semantic"
    assert records[0]["git_commit"] == "abc123"

    stdout = capsys.readouterr().out
    assert "total: 75" in stdout
    assert "Tokens used in this run: 75" in stdout


def test_run_eval_extracts_trace_and_llm_calls(tmp_path, monkeypatch):
    _setup_chroma(monkeypatch, tmp_path, populated_repos=("owner__repo",))
    monkeypatch.setitem(run_eval.SYSTEMS, "S3", ("semantic", ""))

    def fake_run_query(req):
        return _fake_answer(
            tokens=120,
            trace={"llm_calls": 3, "attempts": [{"status": "ok"}]},
            source="graph",
        )

    monkeypatch.setattr(run_eval, "run_query", fake_run_query)
    monkeypatch.setattr(run_eval, "git_commit", lambda: "def456")

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--split", "dev",
            "--systems", "S3",
            "--out", str(out_path),
        ],
    )

    assert run_eval.main() == 0
    record = json.loads(out_path.read_text(encoding="utf-8").strip())
    assert record["llm_calls"] == 3
    assert record["trace"] == {"llm_calls": 3, "attempts": [{"status": "ok"}]}
    assert record["retrieved"][0]["source"] == "graph"


def test_run_eval_resumes_and_continues_on_error(tmp_path, monkeypatch):
    _setup_chroma(monkeypatch, tmp_path, populated_repos=("owner__repo",))
    calls = []
    should_fail = True

    def fake_run_query(req):
        calls.append((req.repo_id, req.mode, req.question))
        if should_fail and req.mode == "baseline":
            raise RuntimeError("Transient LLM failure")
        return _fake_answer(tokens=15)

    monkeypatch.setattr(run_eval, "run_query", fake_run_query)
    monkeypatch.setattr(run_eval, "git_commit", lambda: "abc123")

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--split", "dev",
            "--systems", "S0,S2",
            "--out", str(out_path),
        ],
    )

    # First run: S0 fails, S2 succeeds
    assert run_eval.main() == 0
    first_records = [
        json.loads(line)
        for line in out_path.read_text(encoding="utf-8").splitlines()
    ]
    assert len(first_records) == 2
    assert "RuntimeError: Transient LLM failure" in first_records[0]["error"]
    assert first_records[0]["llm_calls"] == 0
    assert first_records[1]["error"] is None

    # Second run: S0 is retried and succeeds, S2 is skipped
    should_fail = False
    calls.clear()
    assert run_eval.main() == 0
    assert calls == [("owner__repo", "baseline", "How does foo work?")]

    all_records = [
        json.loads(line)
        for line in out_path.read_text(encoding="utf-8").splitlines()
    ]
    assert len(all_records) == 3
    assert all_records[2]["system"] == "S0"
    assert all_records[2]["error"] is None


def test_run_eval_rejects_s3_s4_and_unsupported_modes_before_output(
    tmp_path, monkeypatch, capsys
):
    _setup_chroma(monkeypatch, tmp_path, populated_repos=("owner__repo",))
    monkeypatch.setattr(
        run_eval,
        "run_query",
        lambda req: (_ for _ in ()).throw(AssertionError("run_query must not be called")),
    )
    monkeypatch.setitem(run_eval.SYSTEMS, "S9", ("flow", ""))

    q_path = tmp_path / "questions.json"
    _write_questions(q_path)

    for system, expected_mode in (("S3", "paper_graph"), ("S4", "paper_both"), ("S9", "flow")):
        out_path = tmp_path / f"out_{system}" / "answers.jsonl"
        monkeypatch.setattr(
            sys,
            "argv",
            [
                "run_eval",
                "--questions", str(q_path),
                "--systems", system,
                "--out", str(out_path),
            ],
        )

        rc = run_eval.main()
        out = capsys.readouterr().out
        assert rc != 0
        assert system in out
        assert expected_mode in out
        assert not out_path.exists()
        assert not out_path.parent.exists()


def test_run_eval_rejects_missing_naive_collection_before_output(
    tmp_path, monkeypatch, capsys
):
    _setup_chroma(monkeypatch, tmp_path, populated_repos=("owner__repo",))
    monkeypatch.setattr(
        run_eval,
        "run_query",
        lambda req: (_ for _ in ()).throw(AssertionError("run_query must not be called")),
    )

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "out_missing_naive" / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--systems", "S1",
            "--out", str(out_path),
        ],
    )

    rc = run_eval.main()
    out = capsys.readouterr().out
    assert rc != 0
    assert "S1" in out
    assert "owner__repo__naive" in out
    assert collection_name("owner__repo__naive") in out
    assert not out_path.exists()


def test_run_eval_rejects_empty_naive_collection_before_output(
    tmp_path, monkeypatch, capsys
):
    _setup_chroma(
        monkeypatch,
        tmp_path,
        populated_repos=("owner__repo",),
        empty_repos=("owner__repo__naive",),
    )
    monkeypatch.setattr(
        run_eval,
        "run_query",
        lambda req: (_ for _ in ()).throw(AssertionError("run_query must not be called")),
    )

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "out_empty_naive" / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--systems", "S1",
            "--out", str(out_path),
        ],
    )

    rc = run_eval.main()
    out = capsys.readouterr().out
    assert rc != 0
    assert "S1" in out
    assert "owner__repo__naive" in out
    assert collection_name("owner__repo__naive") in out
    assert not out_path.exists()


def test_run_eval_rejects_missing_ast_collection_for_s2_and_s5(
    tmp_path, monkeypatch, capsys
):
    _setup_chroma(monkeypatch, tmp_path, populated_repos=("owner__repo__naive",))
    monkeypatch.setattr(
        run_eval,
        "run_query",
        lambda req: (_ for _ in ()).throw(AssertionError("run_query must not be called")),
    )

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "out_missing_ast" / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--systems", "S2,S5",
            "--out", str(out_path),
        ],
    )

    rc = run_eval.main()
    out = capsys.readouterr().out
    assert rc != 0
    assert "S2" in out
    assert "S5" in out
    assert "owner__repo" in out
    assert collection_name("owner__repo") in out
    assert not out_path.exists()


def test_run_eval_checks_multiple_repositories(tmp_path, monkeypatch, capsys):
    _setup_chroma(monkeypatch, tmp_path, populated_repos=("repo__one",))
    monkeypatch.setattr(
        run_eval,
        "run_query",
        lambda req: (_ for _ in ()).throw(AssertionError("run_query must not be called")),
    )

    questions = [
        {
            "id": "q1",
            "repo_id": "repo__one",
            "repo_group": "g1",
            "question": "Q1?",
            "type": "function_behavior",
            "gold_evidence": ["a.b"],
            "reference_answer": "R1.",
            "split": "dev",
        },
        {
            "id": "q2",
            "repo_id": "repo__two",
            "repo_group": "g2",
            "question": "Q2?",
            "type": "function_behavior",
            "gold_evidence": ["c.d"],
            "reference_answer": "R2.",
            "split": "test",
        },
    ]
    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "out_multi" / "answers.jsonl"
    _write_questions(q_path, questions=questions)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--systems", "S2",
            "--out", str(out_path),
        ],
    )

    rc = run_eval.main()
    out = capsys.readouterr().out
    assert rc != 0
    assert "S2" in out
    assert "repo__two" in out
    assert collection_name("repo__two") in out
    assert not out_path.exists()


def test_run_eval_proceeds_when_all_required_collections_valid(tmp_path, monkeypatch):
    _setup_chroma(
        monkeypatch,
        tmp_path,
        populated_repos=("owner__repo", "owner__repo__naive"),
    )
    calls = []

    def fake_run_query(req):
        calls.append((req.repo_id, req.mode))
        return _fake_answer(tokens=10)

    monkeypatch.setattr(run_eval, "run_query", fake_run_query)
    monkeypatch.setattr(run_eval, "git_commit", lambda: "abc123")

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--split", "dev",
            "--systems", "S0,S1,S2,S5",
            "--out", str(out_path),
        ],
    )

    assert run_eval.main() == 0
    assert calls == [
        ("owner__repo", "baseline"),
        ("owner__repo__naive", "semantic"),
        ("owner__repo", "semantic"),
        ("owner__repo", "hybrid"),
    ]


def test_run_eval_s0_baseline_does_not_require_chroma_collection(tmp_path, monkeypatch):
    missing_chroma_dir = tmp_path / "nonexistent_chroma"
    monkeypatch.setattr(run_eval.settings, "CHROMA_PATH", str(missing_chroma_dir))
    monkeypatch.setattr(run_eval, "run_query", lambda req: _fake_answer(tokens=12))
    monkeypatch.setattr(run_eval, "git_commit", lambda: "abc123")

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--split", "dev",
            "--systems", "S0",
            "--out", str(out_path),
        ],
    )

    assert run_eval.main() == 0
    assert not missing_chroma_dir.exists()
    record = json.loads(out_path.read_text(encoding="utf-8").strip())
    assert record["system"] == "S0"
    assert record["mode"] == "baseline"


def test_preflight_does_not_create_collections(tmp_path, monkeypatch):
    chroma_dir, client = _setup_chroma(
        monkeypatch,
        tmp_path,
        populated_repos=("existing__repo",),
    )
    before_names = {col.name for col in client.list_collections()}

    q_path = tmp_path / "questions.json"
    out_path = tmp_path / "answers.jsonl"
    _write_questions(q_path)

    monkeypatch.setattr(
        sys,
        "argv",
        [
            "run_eval",
            "--questions", str(q_path),
            "--systems", "S1,S2",
            "--out", str(out_path),
        ],
    )

    rc = run_eval.main()
    after_names = {col.name for col in client.list_collections()}

    assert rc != 0
    assert after_names == before_names == {collection_name("existing__repo")}
    assert not out_path.exists()

    # Also verify missing chroma directory itself is not created
    missing_chroma = tmp_path / "missing_chroma"
    monkeypatch.setattr(run_eval.settings, "CHROMA_PATH", str(missing_chroma))
    assert run_eval.main() != 0
    assert not missing_chroma.exists()
