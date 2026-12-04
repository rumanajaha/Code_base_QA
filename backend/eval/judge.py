"""LLM-as-a-judge evaluation for repository QA answers."""

import json
import re
from pathlib import Path

from app.config import settings
from app.generation import llm_client


RUBRIC_PATH = Path(__file__).resolve().parents[2] / "eval" / "judge_prompt.md"
SCORE_KEYS = ("correctness", "completeness", "faithfulness")


def _load_rubric() -> str:
    return RUBRIC_PATH.read_text(encoding="utf-8-sig")


def _parse_response(raw: str) -> dict:
    """Parse and validate a judge JSON object."""
    cleaned = re.sub(
        r"<think>.*?</think>", "", raw, flags=re.DOTALL | re.IGNORECASE
    )
    cleaned = re.sub(r"```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = cleaned.replace("```", "").strip()

    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start == -1 or end < start:
        raise ValueError("Judge response does not contain a JSON object")

    result = json.loads(cleaned[start : end + 1])

    if not isinstance(result, dict):
        raise ValueError("Judge response must be a JSON object")

    for key in SCORE_KEYS:
        value = result.get(key)
        if isinstance(value, bool) or not isinstance(value, int):
            raise ValueError(f"{key} must be an integer")
        if not 1 <= value <= 10:
            raise ValueError(f"{key} must be between 1 and 10")

    reason = result.get("reason")
    if not isinstance(reason, str) or not reason.strip():
        raise ValueError("reason must be a non-empty string")

    return {
        "correctness": result["correctness"],
        "completeness": result["completeness"],
        "faithfulness": result["faithfulness"],
        "reason": reason.strip(),
        "overall": round(
            sum(result[key] for key in SCORE_KEYS) / len(SCORE_KEYS), 2
        ),
    }


def _error_result(message: str) -> dict:
    return {
        "error": message,
        "correctness": None,
        "completeness": None,
        "faithfulness": None,
        "overall": None,
        "reason": "Judge returned an error.",
    }


def judge_answer(
    question: str,
    reference: str,
    candidate: str,
    model: str | None = None,
    use_cache: bool = True,
) -> dict:
    """Score a candidate answer against its reference, without system identity."""
    if not reference or not reference.strip():
        reference = (
            "The candidate should say the repository does not contain the answer"
        )

    prompt = (
        f"QUESTION:\n{question}\n\n"
        f"REFERENCE ANSWER:\n{reference}\n\n"
        f"CANDIDATE ANSWER:\n{candidate}"
    )

    judge_model = model or settings.LLM_JUDGE_MODEL

    for attempt in range(2):
        try:
            raw, _ = llm_client.generate(
                prompt=prompt,
                system=_load_rubric(),
                model=judge_model,
                use_cache=use_cache if attempt == 0 else False,
            )
            return _parse_response(raw)
        except (ValueError, json.JSONDecodeError, TypeError) as exc:
            if attempt == 0:
                prompt += "\n\nReturn only valid JSON matching the required schema."
                continue
            return _error_result(f"Invalid judge response after retry: {exc}")
        except Exception as exc:
            return _error_result(f"Judge provider error: {exc}")

    return _error_result("Judge failed unexpectedly.")
