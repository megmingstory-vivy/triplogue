# ======================================
# ここの責務
# payload（JSON）を受け取って生成するだけ
# バリデーション＆フィードバックリトライ
# ======================================
# 初期仕様
# 3回まで生成（1回目→NGなら違反抽出→2回目はフィードバック付き→…）
# ダメなら 422相当の例外を投げる（FastAPI側でHTTPExceptionに変換）
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from typing import Any

from services.llm.client import get_openai_client, load_llm_config
from services.llm.prompts import (
    SYSTEM_PROMPT,
    DEVELOPER_PROMPT,
    FIXED_UNPLACED_SENTENCE,
    build_feedback_developer_message,
)


class LLMValidationError(Exception):
    def __init__(self, violations: list[str], last_text: str):
        super().__init__("LLM output violated constraints")
        self.violations = violations
        self.last_text = last_text


# MVP用：まずは“高確率で混ざるやつ”だけ禁則にするのがおすすめ
FORBIDDEN_PHRASES = [
    "だから",
    "結果的に",
    "振り返ると",
    "一方で",
    "しかし",
    "しばらくして",
    "やがて",
    "何度も",
    "よく",
    "多く",
    "いつも",
    "毎回",
    "この旅は",
]

BULLET_LINE_RE = re.compile(r"(?m)^\s*([-*•・])\s+")


@dataclass(frozen=True)
class GenerateResult:
    text: str
    attempt_count: int


def _validate_output(text: str, *, has_unplaced_photos: bool) -> list[str]:
    violations: list[str] = []

    # 箇条書き
    if BULLET_LINE_RE.search(text):
        violations.append("箇条書き形式が含まれている（行頭の -, *, •, ・ など）")

    # 禁止語
    for p in FORBIDDEN_PHRASES:
        if p in text:
            violations.append(f"禁止語/禁止表現が含まれている: 「{p}」")

    # 固定文（EXIFなし素材がある時のみ必須）
    if has_unplaced_photos and FIXED_UNPLACED_SENTENCE not in text:
        violations.append("EXIFなし素材ありなのに固定文が末尾に含まれていない")

    # EXIFなし素材が無いのに固定文があるのは、仕様的には“出してほしくない”ので検出（任意）
    if (not has_unplaced_photos) and (FIXED_UNPLACED_SENTENCE in text):
        violations.append("EXIFなし素材なしなのに固定文が含まれている")

    return violations


def generate_trip_text(
    payload: dict[str, Any],
    *,
    max_attempts: int = 3,
) -> GenerateResult:
    """
    payload例:
      {
        "trip": {"title_hint": "...", "generated_text_exists": false},
        "pins": [{"day_index":1,"time_bucket":"morning","one_liner":"..."}],
        "has_unplaced_photos": true
      }
    """
    cfg = load_llm_config()
    client = get_openai_client()

    # userに渡すJSON（そのまま）
    user_json = json.dumps(payload, ensure_ascii=False)

    # has_unplaced_photos は validation にも使う
    has_unplaced_photos = bool(payload.get("has_unplaced_photos", False))

    last_text = ""
    last_violations: list[str] = []

    for attempt in range(1, max_attempts + 1):
        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "developer", "content": DEVELOPER_PROMPT},
        ]

        if attempt >= 2:
            # 2回目以降だけフィードバックを追加（developerに入れるのが安定しやすい）
            messages.append(
                {
                    "role": "developer",
                    "content": build_feedback_developer_message(last_violations),
                }
            )

        messages.append({"role": "user", "content": user_json})

        # Responses API（OpenAI推奨） :contentReference[oaicite:1]{index=1}
        resp = client.responses.create(
            model=cfg.model,
            input=messages,
            temperature=cfg.temperature,
            max_output_tokens=cfg.max_output_tokens,
            timeout=cfg.timeout_seconds,
        )

        # SDKには output_text helper がある（便利） :contentReference[oaicite:2]{index=2}
        text = (resp.output_text or "").strip()
        last_text = text

        violations = _validate_output(text, has_unplaced_photos=has_unplaced_photos)
        if not violations:
            return GenerateResult(text=text, attempt_count=attempt)

        last_violations = violations

    # 3回ともダメなら失敗
    raise LLMValidationError(violations=last_violations, last_text=last_text)
