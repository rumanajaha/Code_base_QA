# Experiment Log

## Experiment 1: Baseline RAG Evaluation
### Objective
### Hypothesis
### Methodology
### Results
### Key Takeaways

## Experiment 2: Semantic vs. Hybrid Graph Retrieval
### Objective
### Hypothesis
### Methodology
### Results
### Key Takeaways

## Experiment 3: Adaptive Policy Performance
### Objective
### Hypothesis
### Methodology
### Results
### Key Takeaways

## Experiment 4: T8 Benchmark & T7 Judge Run (`t8_20261204`)
### Dataset & Index Configuration
- **Dataset**: `eval/questions.json` (24 questions: `neubig__starter-repo` 12, `mini_shop` 12; `dev`: 13, `test`: 11; `function_behavior`: 10, `code_flow`: 5, `test_coverage`: 3, `cli_behavior`: 1, `unanswerable`: 5).
- **Indexed ChromaDB collections**:
  - `repo_neubig__starter-repo` (9 AST chunks) and `repo_neubig__starter-repo__naive` (5 naive chunks)
  - `repo_mini_shop` (43 AST chunks) and `repo_mini_shop__naive` (13 naive chunks)
- **Models**: Generator `openai/gpt-oss-120b`, Judge `qwen/qwen3.8-27b` (`temperature=0`).

### Systems Evaluated & Exclusions
- **Evaluated**: `S0` (`baseline`), `S1` (`semantic`, `__naive`), `S2` (`semantic`, AST) — 72/72 question-system pairs completed cleanly across 24 questions (`eval/results/t8_20261204/answers_valid.jsonl`; raw log with initial Groq 8000-TPM rate-limit retries in `answers.jsonl`).
- **Excluded (unimplemented)**: `S3` (`paper_graph`), `S4` (`paper_both`), `S6` (`flow`) — rejected by `run_eval.py` pre-flight.
- **Blocked**: `S5` (`hybrid`) — Neo4j (`localhost:7687`) / Docker Desktop daemon not running during this run.

### Judge Results (`eval/results/t8_20261204/judge_scores.jsonl`, `n=72`, `errors=0`, `repeat=1`)
- `S0` (`n=24`): correctness `2.29` (std `3.00`), completeness `2.25` (std `3.01`), faithfulness `2.67` (std `3.37`), overall `2.40` (std `3.01`)
- `S1` (`n=24`): correctness `9.83` (std `0.48`), completeness `9.75` (std `1.03`), faithfulness `9.79` (std `0.59`), overall `9.79` (std `0.62`)
- `S2` (`n=24`): correctness `9.62` (std `0.88`), completeness `9.50` (std `1.29`), faithfulness `9.50` (std `1.18`), overall `9.54` (std `1.08`)

### Calibration & Known Limitations
- **Manual calibration**: `0/10` blind human scores completed (prior `eval/results/smoke/calibration_scores.jsonl` contains only 3 synthetic LLM-judged examples, not human scores). A 10-item blind dev-split sheet is ready at `eval/results/t8_20261204/calibration_blind_sheet.md` (and `.json`).
- **Repeat stability**: Run executed with `--repeat 1`; multi-repeat judge stability check not yet run.
- **Rate-limit retry fix**: Updated `backend/app/generation/llm_client.py` to honor `retry-after` (or 12s×attempt fallback) on HTTP 429 `RateLimitError` instead of 1s+2s backoff.
