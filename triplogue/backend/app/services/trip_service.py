# ここの責務
# ・DBから trip / pins を取ってくる
# ・pins を 確定順に並べる（order_index → occurred_at → created_at）
# ・LLMに渡す payload を組み立てる（= build_llm_payload）
# ・生成結果を trips に保存する（generated_text / generated_at）

from app.services.llm.generate_service import generate_trip_text


def build_llm_payload(trip: dict, pins: list[dict]) -> dict:
    placed = []
    has_unplaced = False

    # DBから取った pins をループ
    for p in pins:
        day_index = p.get("day_index")
        time_bucket = p.get("time_bucket")
        one_liner = p.get("one_liner")

        if day_index is None or time_bucket is None:
            has_unplaced = True
            continue

        # ピンの実データをLLMに渡す
        placed.append(
            {
                "day_index": day_index,
                "time_bucket": time_bucket,
                "one_liner": one_liner,
            }
        )

    return {
        "trip": {
            "title_hint": trip.get("title") or "",
            "generated_text_exists": trip.get("generated_text") is not None,
        },
        "pins": placed,
        "has_unplaced_photos": has_unplaced,
    }


def generate_from_trip_data(trip: dict, pins: list[dict]) -> str:
    """
    まずは保存しない。
    純粋にLLM生成だけ確認する用。
    """

    payload = build_llm_payload(trip, pins)
    result = generate_trip_text(payload, max_attempts=3)
    return result.text
