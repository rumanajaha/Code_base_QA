# Decision Log

## ADR-001: AST-Based Chunking with Tree-Sitter
### Context
### Decision
### Consequences

## ADR-002: Dual Storage (ChromaDB + Neo4j)
### Context
### Decision
### Consequences

## ADR-003: Hybrid and Adaptive Retrieval Policy
### Context
### Decision
### Consequences

## ADR-004: Grounding Verification and Confidence Scoring
### Context
### Decision
### Consequences

## ADR-005: T7 LLM-as-a-Judge & T8 Benchmark Runner
### Context
Comparing retrieval strategies (`baseline`, naive `semantic`, AST `semantic`, `hybrid`, and future `paper_graph`/`paper_both`) requires isolated indexes, reproducible evaluation runs, and blind LLM grading separated from the answer generator.

### Decision
- **Judge model isolation**: Added optional `model` parameter to `backend/app/generation/llm_client.py` (`_cache_key` includes `model`) and configured `LLM_JUDGE_MODEL=qwen/qwen3.8-27b` separately from `LLM_MODEL=openai/gpt-oss-120b`.
- **Blind rubric & validation**: `backend/eval/judge.py` loads `eval/judge_prompt.md` (1–10 integer scores on `correctness`, `completeness`, `faithfulness`; empty-reference rule for unanswerable items), strips system/mode/context identity from prompts, retries invalid JSON once with `use_cache=False`, and returns error records instead of crashing.
- **Naive vs. AST collection isolation**: `backend/app/ingest_service.py` (`resolve_storage_repo_id`) stores naive chunks under `<repo_id>__naive` and skips Neo4j graph indexing when `chunker="naive"`.
- **Pre-flight & resumability**: `backend/scripts/run_eval.py` refuses unimplemented modes (`S3`, `S4`, `S6`) and verifies non-empty ChromaDB collections read-only before creating output files, resuming skipped `(question_id, system)` pairs on re-runs.

### Known Judge Biases & Limitations
- **Verbosity bias**: Longer, well-structured answers can receive slightly higher completeness/correctness scores even when succinct answers cover the same facts.
- **Leniency & ceiling effects**: On small, single-file repositories (`neubig__starter-repo`, `mini_shop`), retrieved answers frequently score `9–10`, compressing separation between `S1` and `S2`.
- **Self-preference / family bias**: Using a separate model family (`qwen/qwen3.8-27b` vs `openai/gpt-oss-120b`) reduces self-preference bias, though shared pretraining patterns can remain.
- **Position & central-tendency bias**: Mitigated via single-candidate grading against a reference answer and explicit 1–2 / 3–4 / 5–6 / 7–8 / 9–10 rubric anchors; calibration against 10 blind human scores is pending (`eval/results/t8_20261204/calibration_blind_sheet.md`).
