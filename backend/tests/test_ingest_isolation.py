"""Focused tests verifying AST vs naive ChromaDB collection isolation."""

import sys
from pathlib import Path

from app import ingest_service
from app.indexing import vector_store
from app.indexing.vector_store import VectorStore, collection_name
from backend.scripts import ingest_repo


class _FakeEmbedder:
    def embed(self, texts: list[str]) -> list[list[float]]:
        return [[float(idx + 1), 0.5, 0.25] for idx, _ in enumerate(texts)]


def _make_sample_repo(base_dir: Path) -> Path:
    repo_dir = base_dir / "owner__repo"
    repo_dir.mkdir(parents=True, exist_ok=True)
    (repo_dir / "mod.py").write_text(
        "def alpha():\n    return 1\n\ndef beta():\n    return alpha()\n",
        encoding="utf-8",
    )
    return repo_dir


def _isolate_storage(monkeypatch, tmp_path: Path):
    chroma_dir = tmp_path / "chroma"
    repos_dir = tmp_path / "repos"
    registry_path = tmp_path / "repos.json"
    monkeypatch.setattr(vector_store.settings, "CHROMA_PATH", str(chroma_dir))
    monkeypatch.setattr(ingest_service.settings, "CHROMA_PATH", str(chroma_dir))
    monkeypatch.setattr(ingest_service.settings, "REPOS_DIR", str(repos_dir))
    monkeypatch.setattr(ingest_service, "REGISTRY_PATH", registry_path)
    monkeypatch.setattr(vector_store, "get_embedder", lambda: _FakeEmbedder())
    return chroma_dir


def test_ast_uses_base_collection_and_naive_uses_naive_collection(tmp_path, monkeypatch):
    _isolate_storage(monkeypatch, tmp_path)
    repo_dir = _make_sample_repo(tmp_path)

    ast_summary = ingest_service.ingest_repository(
        source=repo_dir,
        repo_id="owner__repo",
        chunker="ast",
        build_graph=False,
    )
    naive_summary = ingest_service.ingest_repository(
        source=repo_dir,
        repo_id="owner__repo",
        chunker="naive",
        build_graph=False,
    )

    assert ast_summary["repo_id"] == "owner__repo"
    assert naive_summary["repo_id"] == "owner__repo__naive"

    ast_store = VectorStore("owner__repo")
    naive_store = VectorStore("owner__repo__naive")
    assert ast_store.collection_name == collection_name("owner__repo")
    assert naive_store.collection_name == collection_name("owner__repo__naive")
    assert ast_store.collection_count() == ast_summary["chunks"] > 0
    assert naive_store.collection_count() == naive_summary["chunks"] > 0


def test_naive_ingestion_never_invokes_neo4j_graph_building(tmp_path, monkeypatch):
    _isolate_storage(monkeypatch, tmp_path)
    repo_dir = _make_sample_repo(tmp_path)

    graph_calls = []

    def fail_if_called(name):
        def _recorder(*args, **kwargs):
            graph_calls.append(name)
        return _recorder

    for fn_name in ("clear_repo", "ensure_schema", "write_chunks", "write_edges", "graph_counts"):
        monkeypatch.setattr(ingest_service, fn_name, fail_if_called(fn_name))

    summary = ingest_service.ingest_repository(
        source=repo_dir,
        repo_id="owner__repo",
        chunker="naive",
        build_graph=True,
    )

    assert graph_calls == []
    assert summary["repo_id"] == "owner__repo__naive"
    assert summary["graph_nodes"] == 0
    assert summary["graph_edges"] == 0

    # Also verify CLI wrapper passes build_graph=False for --chunker naive --graph
    monkeypatch.setattr(
        sys,
        "argv",
        ["ingest_repo", str(repo_dir), "--chunker", "naive", "--graph"],
    )
    ingest_repo.main()
    assert graph_calls == []


def test_ast_and_naive_collections_coexist_without_overwriting(tmp_path, monkeypatch):
    _isolate_storage(monkeypatch, tmp_path)
    repo_dir = _make_sample_repo(tmp_path)

    for fn_name in ("clear_repo", "ensure_schema", "write_chunks", "write_edges"):
        monkeypatch.setattr(ingest_service, fn_name, lambda *args, **kwargs: None)
    monkeypatch.setattr(
        ingest_service,
        "graph_counts",
        lambda *args, **kwargs: {"total_nodes": 3, "total_edges": 2},
    )

    # 1. Ingest AST first, then naive
    ingest_service.ingest_repository(
        source=repo_dir,
        repo_id="owner__repo",
        chunker="ast",
        build_graph=True,
    )
    ast_before = sorted(
        VectorStore("owner__repo").collection.get(include=["metadatas"])["metadatas"],
        key=lambda m: m["id"],
    )

    ingest_service.ingest_repository(
        source=repo_dir,
        repo_id="owner__repo",
        chunker="naive",
        build_graph=False,
    )

    ast_after = sorted(
        VectorStore("owner__repo").collection.get(include=["metadatas"])["metadatas"],
        key=lambda m: m["id"],
    )
    naive_after = sorted(
        VectorStore("owner__repo__naive").collection.get(include=["metadatas"])["metadatas"],
        key=lambda m: m["id"],
    )

    assert ast_after == ast_before
    assert all(m["node_type"] != "window" for m in ast_after)
    assert all(m["node_type"] == "window" for m in naive_after)

    # 2. Re-ingest AST and confirm naive collection remains intact
    ingest_service.ingest_repository(
        source=repo_dir,
        repo_id="owner__repo",
        chunker="ast",
        build_graph=False,
    )
    naive_final = sorted(
        VectorStore("owner__repo__naive").collection.get(include=["metadatas"])["metadatas"],
        key=lambda m: m["id"],
    )
    assert naive_final == naive_after
    assert all(m["node_type"] == "window" for m in naive_final)


def test_delete_repo_removes_both_ast_and_naive_collections_safely(tmp_path, monkeypatch):
    _isolate_storage(monkeypatch, tmp_path)
    repo_dir = _make_sample_repo(tmp_path)

    cleared_repos = []
    monkeypatch.setattr(ingest_service, "clear_repo", lambda rid: cleared_repos.append(rid))

    ingest_service.ingest_repository(source=repo_dir, repo_id="owner__repo", chunker="ast", build_graph=False)
    ingest_service.ingest_repository(source=repo_dir, repo_id="owner__repo", chunker="naive", build_graph=False)
    ingest_service.ingest_repository(source=repo_dir, repo_id="other__repo", chunker="ast", build_graph=False)

    ingest_service.delete_repo("owner__repo")

    client = VectorStore("other__repo").client
    remaining_names = {col.name for col in client.list_collections()}

    assert collection_name("owner__repo") not in remaining_names
    assert collection_name("owner__repo__naive") not in remaining_names
    assert collection_name("other__repo") in remaining_names
    assert cleared_repos == ["owner__repo"]
