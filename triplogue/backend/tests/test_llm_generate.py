# まずはpayloadが正しく作れる、generate_serviceが呼べる
from dotenv import load_dotenv

from app.services.llm.generate_service import LLMValidationError
from app.services.trip_service import generate_from_trip_data

load_dotenv()


def main():
    trip = {"title": "10月、プラハでの旅", "generated_text": None}
    pins = [
        {"day_index": 1, "time_bucket": "morning", "one_liner": "空港から市内へ移動"},
        {"day_index": 1, "time_bucket": "afternoon", "one_liner": "路地を歩く"},
        {"day_index": None, "time_bucket": None, "one_liner": "EXIFなし"},
    ]

    try:
        text = generate_from_trip_data(trip, pins)
        print("=== GENERATED ===")
        print(text)
    except LLMValidationError as e:
        print("=== VALIDATION FAILED ===")
        for v in e.violations:
            print("-", v)
        print("\n=== LAST TEXT ===")
        print(e.last_text)


if __name__ == "__main__":
    main()
