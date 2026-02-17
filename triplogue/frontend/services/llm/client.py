# services/llm/client.py
import os
from dataclasses import dataclass

from openai import OpenAI


@dataclass(frozen=True)
class LLMConfig:
    model: str
    temperature: float
    timeout_seconds: float
    max_output_tokens: int


def load_llm_config() -> LLMConfig:
    # MVPおすすめ：安定寄り（温度3割未満）
    model = os.environ.get("OPENAI_MODEL", "gpt-5-mini")
    temperature = float(os.environ.get("OPENAI_TEMPERATURE", "0.2"))
    timeout_seconds = float(os.environ.get("OPENAI_TIMEOUT_SECONDS", "30"))
    max_output_tokens = int(os.environ.get("OPENAI_MAX_OUTPUT_TOKENS", "1400"))

    return LLMConfig(
        model=model,
        temperature=temperature,
        timeout_seconds=timeout_seconds,
        max_output_tokens=max_output_tokens,
    )


_client: OpenAI | None = None


def get_openai_client() -> OpenAI:
    global _client
    if _client is None:
        # OPENAI_API_KEY を env に置く
        _client = OpenAI(api_key=os.environ.get("OPENAI_API_KEY"))
    return _client
