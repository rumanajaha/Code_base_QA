import json

from eval import judge


VALID_RESPONSE = (
    '{"correctness": 9, "completeness": 8, '
    '"faithfulness": 10, "reason": "Accurate answer."}'
)


def test_judge_valid_json(monkeypatch):
    monkeypatch.setattr(
        judge.llm_client,
        "generate",
        lambda **kwargs: (VALID_RESPONSE, 50),
    )

    result = judge.judge_answer("Question?", "Reference.", "Candidate.")

    assert result["overall"] == 9.0
    assert result["correctness"] == 9
    assert result["completeness"] == 8
    assert result["faithfulness"] == 10


def test_judge_json_inside_markdown_fence(monkeypatch):
    monkeypatch.setattr(
        judge.llm_client,
        "generate",
        lambda **kwargs: (
            f"```json\n{VALID_RESPONSE}\n```",
            50,
        ),
    )

    result = judge.judge_answer("Q", "R", "C")

    assert result["overall"] == 9.0


def test_judge_parses_json_with_prose_and_think_tags(monkeypatch):
    response = (
        "<think>Internal reasoning.</think>\n"
        "Here is the evaluation:\n"
        f"{VALID_RESPONSE}"
    )

    monkeypatch.setattr(
        judge.llm_client,
        "generate",
        lambda **kwargs: (response, 50),
    )

    result = judge.judge_answer("Q", "R", "C")

    assert result["correctness"] == 9
    assert result["overall"] == 9.0


def test_judge_retries_invalid_json_without_cache(monkeypatch):
    calls = []

    def fake_generate(**kwargs):
        calls.append(kwargs)

        if len(calls) == 1:
            return "not json", 10

        return (VALID_RESPONSE, 10)

    monkeypatch.setattr(judge.llm_client, "generate", fake_generate)

    result = judge.judge_answer("Q", "R", "C")

    assert result["overall"] == 9.0
    assert len(calls) == 2
    assert "Return only valid JSON" in calls[1]["prompt"]
    assert calls[0]["use_cache"] is True
    assert calls[1]["use_cache"] is False


def test_judge_respects_cache_disabled(monkeypatch):
    calls = []

    def fake_generate(**kwargs):
        calls.append(kwargs)
        return (VALID_RESPONSE, 10)

    monkeypatch.setattr(judge.llm_client, "generate", fake_generate)

    judge.judge_answer("Q", "R", "C", use_cache=False)

    assert len(calls) == 1
    assert calls[0]["use_cache"] is False


def test_judge_rejects_out_of_range_scores(monkeypatch):
    responses = iter([
        '{"correctness": 11, "completeness": 8, '
        '"faithfulness": 8, "reason": "Invalid."}',
        '{"correctness": 11, "completeness": 8, '
        '"faithfulness": 8, "reason": "Still invalid."}',
    ])

    monkeypatch.setattr(
        judge.llm_client,
        "generate",
        lambda **kwargs: (next(responses), 10),
    )

    result = judge.judge_answer("Q", "R", "C")

    assert result["overall"] is None
    assert "error" in result


def test_judge_uses_empty_reference_fallback(monkeypatch):
    captured = {}

    def fake_generate(**kwargs):
        captured.update(kwargs)
        return (VALID_RESPONSE, 10)

    monkeypatch.setattr(judge.llm_client, "generate", fake_generate)

    judge.judge_answer("Q", "", "C")

    assert (
        "The candidate should say the repository does not contain the answer"
        in captured["prompt"]
    )


def test_judge_handles_provider_exception(monkeypatch):
    def fake_generate(**kwargs):
        raise RuntimeError("Provider unavailable")

    monkeypatch.setattr(judge.llm_client, "generate", fake_generate)

    result = judge.judge_answer("Q", "R", "C")

    assert result["overall"] is None
    assert "error" in result
    assert "Provider unavailable" in result["error"]


def test_judge_uses_configured_default_model(monkeypatch):
    captured = {}

    def fake_generate(**kwargs):
        captured.update(kwargs)
        return (VALID_RESPONSE, 10)

    monkeypatch.setattr(judge.settings, "LLM_JUDGE_MODEL", "test-judge-model")
    monkeypatch.setattr(judge.llm_client, "generate", fake_generate)

    judge.judge_answer("Q", "R", "C")

    assert captured["model"] == "test-judge-model"


def test_judge_prompt_does_not_include_system_name(monkeypatch):
    captured = {}

    def fake_generate(**kwargs):
        captured.update(kwargs)
        return (VALID_RESPONSE, 10)

    monkeypatch.setattr(judge.llm_client, "generate", fake_generate)

    judge.judge_answer("Q", "R", "C")

    assert "S0" not in captured["prompt"]
    assert "S1" not in captured["prompt"]
    assert "system" in captured
    assert "S0" not in captured["system"]