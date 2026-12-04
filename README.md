# codebase-qa

`codebase-qa` is a RAG assistant and benchmark harness for querying and navigating Python repositories. It combines Tree-sitter AST chunking (plus a naive sliding-window chunker baseline), ChromaDB dense vector search (`sentence-transformers/all-mpnet-base-v2`), a Neo4j structural dependency graph (`File`, `Class`, `Function` with `CONTAINS`, `CALLS`, `IMPORTS`), citation verification, a FastAPI backend, and a React + TypeScript workspace UI.

## Implemented Retrieval Modes

| System | Mode | Chunking | Retrieval Strategy |
|---|---|---|---|
| `S0` | `baseline` | — | Direct LLM answer without repository context |
| `S1` | `semantic` (`__naive`) | Naive sliding window (40 lines, 10 overlap) | ChromaDB vector search (`k=5`) |
| `S2` | `semantic` | Tree-sitter AST | ChromaDB vector search (`k=5`) |
| `S3` | `paper_graph` | Tree-sitter AST | LLM-generated read-only Cypher query (up to 1 retry) + chunk-store lookup |
| `S4` | `paper_both` | Tree-sitter AST | Top-5 semantic chunks merged with `paper_graph` results (semantic-first deduplication) |
| `S5` | `hybrid` | Tree-sitter AST | Top-5 semantic seeds + 1-hop Neo4j caller/callee expansion reranked by cosine similarity |

All RAG modes share the same serialized-context token budget (`CONTEXT_TOKEN_BUDGET = 3000`, `len(serialized_context) // 4`) via `fit_items_to_budget` in `backend/app/generation/prompts.py`, truncating oversized first chunks at line boundaries so no chunk exceeds the budget.

> **Note:** `adaptive` mode is declared in the backend schema for future work (`HTTP 501`) and is currently hidden in the frontend UI.

## Running Locally

### 1. Start Neo4j
```sh
docker compose up -d neo4j
```

### 2. Start Backend (FastAPI)
Run from the repository root so `.env` and `./data/` resolve properly:
```sh
source .venv/bin/activate
uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
```
- Health check: `http://127.0.0.1:8000/health`
- API docs: `http://127.0.0.1:8000/docs`

### 3. Start Frontend (React + Vite)
```sh
cd frontend
npm install
npm run dev
```

## Cypher Security & Restricted Database Credentials

LLM-generated Cypher queries (`paper_graph` / `paper_both`) pass through defense-in-depth controls:
1. **Static guard (`backend/app/retrieval/cypher_guard.py`)**: strips comments outside literals, inspects a literal-stripped scan copy, blocks write keywords and procedure namespaces (`CALL`, `apoc`, `dbms`, `gds`, `db`), enforces `MATCH`/`OPTIONAL MATCH`/`WITH`/`UNWIND` + `RETURN ... AS qualified_name`, bounds `LIMIT <= 25` and variable-length hops `<= 4`, restricts labels (`Function`, `Class`, `File`) and relationships (`CALLS`, `CONTAINS`, `IMPORTS`), and requires `{repo_id: $repo_id}` on **every** node pattern.
2. **Read transaction (`backend/app/indexing/graph_store.py`)**: `run_readonly_cypher()` re-validates the query, passes only `$repo_id`, executes inside `session.execute_read(...)` with `@unit_of_work(timeout=5.0)`, and fetches at most `max_rows`.
3. **Restricted Neo4j credentials**: set `NEO4J_READONLY_USER` and `NEO4J_READONLY_PASSWORD` in `.env` so `get_readonly_driver()` authenticates read-only Cypher queries separately from the ingestion/admin user (`NEO4J_USER`).
   - On **Neo4j Enterprise / Aura**, create a read-only role (`CREATE ROLE cypher_reader`, `GRANT TRAVERSE ON GRAPH * NODES *`, `GRANT READ {*} ON GRAPH * NODES *`, `GRANT MATCH {*} ON GRAPH * RELATIONSHIPS *`, `DENY WRITE ON GRAPH *`, `DENY EXECUTE PROCEDURE *`) and assign it to `NEO4J_READONLY_USER`.
   - On **Neo4j Community Edition** (default `neo4j:5` Docker image), native RBAC roles are not available, so `NEO4J_READONLY_USER` falls back to `NEO4J_USER` and read-only enforcement relies on `cypher_guard.py` plus Bolt `session.execute_read()`.

## Running Tests

```sh
PYTHONPATH=.:backend ./.venv/bin/pytest backend/tests -v
npm --prefix frontend run typecheck
```
*(Live Neo4j integration tests in `backend/tests/test_graph_store.py` skip automatically if Neo4j is not running.)*

## Evaluation & Comparative Analysis

1. **Ingest evaluation repositories** (example):
   ```sh
   PYTHONPATH=backend ./.venv/bin/python backend/scripts/ingest_repo.py <repo_url_or_path> --chunker ast --graph
   PYTHONPATH=backend ./.venv/bin/python backend/scripts/ingest_repo.py <repo_url_or_path> --chunker naive
   ```
2. **Run systems `S0`–`S5`** (prefer `--no-cache` for clean latency/token measurements; existing pilot results in `eval/results/t8_20261204/` are preserved):
   ```sh
   PYTHONPATH=.:backend ./.venv/bin/python backend/scripts/run_eval.py --questions eval/questions.json --split all --systems S0,S1,S2,S3,S4,S5 --no-cache --out eval/results/<run_name>/answers.jsonl
   ```
3. **Run LLM-as-a-judge** (automatically skips failed/empty answers, duplicate answers, and prior judge files):
   ```sh
   PYTHONPATH=.:backend ./.venv/bin/python backend/scripts/run_judge.py --results eval/results/<run_name>/answers.jsonl --questions eval/questions.json --repeat 1 --no-cache --out eval/results/<run_name>/judge_scores.jsonl
   ```
4. **Generate CSV tables and SVG comparison charts**:
   ```sh
   PYTHONPATH=.:backend ./.venv/bin/python backend/scripts/analyze_eval.py --answers eval/results/<run_name>/answers.jsonl --judges eval/results/<run_name>/judge_scores.jsonl --questions eval/questions.json --out-dir eval/results/<run_name>/analysis
   ```
