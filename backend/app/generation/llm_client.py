"""LLM API client for answer generation."""

import contextlib
import contextvars
from dataclasses import dataclass
import hashlib
import json
import logging
import time
from pathlib import Path

from openai import (
    APIConnectionError,
    APIStatusError,
    APITimeoutError,
    OpenAI,
    RateLimitError,
)

from app.config import settings

logger = logging.getLogger(__name__)

CACHE_DIR = Path("data/llm_cache")
MAX_RETRIES = 3
REQUEST_TIMEOUT = 30.0
MAX_OUTPUT_TOKENS = 1000


@dataclass
class LLMUsageStats:
    """Tracks logical LLM calls separately from cache hits and provider requests."""

    logical_calls: int = 0
    cache_hits: int = 0
    provider_requests: int = 0
    provider_tokens: int = 0
    cached_tokens_saved: int = 0


_usage_var: contextvars.ContextVar[LLMUsageStats | None] = contextvars.ContextVar(
    "llm_usage_stats",
    default=None,
)
_cache_override_var: contextvars.ContextVar[bool | None] = contextvars.ContextVar(
    "llm_cache_override",
    default=None,
)


@contextlib.contextmanager
def track_usage():
    """Collect LLMUsageStats for all generate() calls within this context."""
    parent = _usage_var.get()
    stats = LLMUsageStats()
    token = _usage_var.set(stats)
    try:
        yield stats
    finally:
        _usage_var.reset(token)
        if parent is not None:
            parent.logical_calls += stats.logical_calls
            parent.cache_hits += stats.cache_hits
            parent.provider_requests += stats.provider_requests
            parent.provider_tokens += stats.provider_tokens
            parent.cached_tokens_saved += stats.cached_tokens_saved


@contextlib.contextmanager
def cache_mode(enabled: bool):
    """Temporarily force LLM caching on or off within this context."""
    token = _cache_override_var.set(enabled)
    try:
        yield
    finally:
        _cache_override_var.reset(token)


def is_cache_enabled() -> bool:
    """Return effective LLM cache status considering active context overrides."""
    override = _cache_override_var.get()
    return settings.LLM_CACHE_ENABLED if override is None else override


def _cache_key(provider: str, model: str, system: str | None, prompt: str) -> str:
    """Create a stable hash for the request."""
    payload = json.dumps(
        [provider, model, system, prompt],
        ensure_ascii=False,
        separators=(",", ":"),
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _cache_path(key: str) -> Path:
    return CACHE_DIR / f"{key}.json"


def generate(prompt: str, system: str | None = None, model: str | None = None, use_cache: bool = True) -> tuple[str, int | None]:
    """Generate an answer and return (answer text, total tokens used)."""
    provider = settings.LLM_PROVIDER.lower()
    model = model or settings.LLM_MODEL

    if provider not in {"openai", "openai_compatible", "anthropic"}:
        raise ValueError(f"Unsupported LLM provider: {provider}")

    key = _cache_key(provider, model, system, prompt)
    cache_path = _cache_path(key)
    stats = _usage_var.get()
    cache_active = use_cache and is_cache_enabled()

    if cache_active and cache_path.exists():
        try:
            cached = json.loads(cache_path.read_text(encoding="utf-8"))
            logger.info("LLM cache hit: model=%s tokens=0", model)
            if stats is not None:
                stats.logical_calls += 1
                stats.cache_hits += 1
                stats.cached_tokens_saved += int(cached.get("tokens") or 0)
            return cached["text"], 0
        except (OSError, json.JSONDecodeError, KeyError, TypeError):
            logger.warning("Ignoring invalid LLM cache entry: %s", cache_path)

    if provider == "anthropic":
        raise NotImplementedError("Anthropic provider is not implemented yet")

    client = OpenAI(
        api_key=settings.LLM_API_KEY,
        base_url=settings.LLM_BASE_URL or None,
        timeout=REQUEST_TIMEOUT,
        max_retries=0,
    )

    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    for attempt in range(MAX_RETRIES):
        delay: float = 2**attempt
        try:
            if stats is not None:
                stats.provider_requests += 1
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=0,
                max_tokens=MAX_OUTPUT_TOKENS,
            )
            text = response.choices[0].message.content or ""
            usage = response.usage
            total_tokens = usage.total_tokens if usage else None

            logger.info(
                "LLM cache miss: model=%s tokens=%s",
                model,
                total_tokens,
            )

            if stats is not None:
                stats.logical_calls += 1
                stats.provider_tokens += int(total_tokens or 0)

            if cache_active:
                CACHE_DIR.mkdir(parents=True, exist_ok=True)
                cache_path.write_text(
                    json.dumps({"text": text, "tokens": total_tokens}, ensure_ascii=False),
                    encoding="utf-8",
                )

            return text, total_tokens

        except RateLimitError as exc:
            if attempt == MAX_RETRIES - 1:
                raise
            retry_after = (
                exc.response.headers.get("retry-after")
                if getattr(exc, "response", None) is not None
                else None
            )
            try:
                delay = min(max(float(retry_after) + 0.5, 1.0), 60.0) if retry_after else float(12 * (attempt + 1))
            except (TypeError, ValueError):
                delay = float(12 * (attempt + 1))
        except (APIConnectionError, APITimeoutError):
            if attempt == MAX_RETRIES - 1:
                raise
        except APIStatusError as exc:
            if exc.status_code < 500 or attempt == MAX_RETRIES - 1:
                raise

        logger.warning(
            "Temporary LLM request failure; retrying in %s seconds (attempt %s/%s)",
            delay,
            attempt + 1,
            MAX_RETRIES,
        )
        time.sleep(delay)

    raise RuntimeError("LLM request failed after retries")
