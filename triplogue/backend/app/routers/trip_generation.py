# backend\app\routers\trip_generation.py
import traceback
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from supabase import Client

from app.dep.auth import get_current_user
from app.services.llm.generate_service import LLMValidationError
from app.services.trip_service import generate_from_trip_data

router = APIRouter(prefix="/api/trips", tags=["Trips"])

# ----------------------------
# Supabase injection (main.py から注入)
# ----------------------------
_sb: Client | None = None


def set_supabase_client(sb: Client):
    """
    main.py から呼ばれる:
      trips.set_supabase_client(sb)
    """
    global _sb
    _sb = sb


def get_sb() -> Client:
    """
    FastAPI Depends 用:
      sb: Client = Depends(get_sb)
    """
    if _sb is None:
        raise RuntimeError(
            "Supabase client is not set. Call set_supabase_client(sb) in main.py before include_router."
        )
    return _sb


def _current_user_id(user) -> str:
    # get_current_user が返す型に合わせて調整
    # よくあるのは user.id / user["id"]
    return user.id if hasattr(user, "id") else user["id"]


#
# ----------------------------
# Utils
# ----------------------------


@router.get("/ping")
def ping():
    """サーバーが生きてるか確認用"""
    return {"ok": True}


@router.get("/test")
def test_supabase_connection(
    current_user=Depends(get_current_user),
    sb: Client = Depends(get_sb),
):
    """
    Supabase接続ができているかを軽く確認するテスト用API。
    - 認証が通るか（get_current_user）
    - DBにクエリが通るか（get_sb）
    """
    try:
        res = sb.table("trips").select("id,user_id").limit(1).execute()
    except Exception:
        raise HTTPException(status_code=500, detail="Supabase query failed")

    rows = getattr(res, "data", None) or []
    return {
        "ok": True,
        "user": {
            "id": current_user.get("id"),
            "email": current_user.get("email"),
        },
        "rows_count": len(rows),
        "sample": rows[0] if len(rows) > 0 else None,
    }


def _now_iso() -> str:
    """今の時間をISO形式で返す（UTC）"""
    return datetime.now(timezone.utc).isoformat()


def parse_iso(s):
    """ISO文字列をdatetimeにする（失敗したらNone）"""
    if not s:
        return None
    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except ValueError:
        return None


# ----------------------------
# Subscription / Access Control
# ----------------------------


def subscription_is_active(sb: Client, user_id: str) -> bool:
    now_iso = _now_iso()
    res = (
        sb.table("subscriptions")
        .select("id")
        .eq("user_id", user_id)
        .in_("status", ["active", "trialing"])
        .gt("current_period_end", now_iso)
        .limit(1)
        .execute()
    )
    return len(getattr(res, "data", None) or []) > 0


def ensure_access_and_maybe_stamp(sb: Client, user_id: str, trip: dict):
    """
    許可条件:
      - trip.is_free_readable == True
      - または subscription 有効

    無料枠:
      - 実行時に先着1件だけ trips.is_free_readable=true を刻印
    """
    # 1) 既に無料解放されているならOK
    if trip.get("is_free_readable") is True:
        return True, trip

    # 2) サブスク有効ならOK
    if subscription_is_active(sb, user_id):
        return True, trip

    # 3) まだ無料枠が残ってるかカウント
    count_res = (
        sb.table("trips")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .eq("is_free_readable", True)
        .execute()
    )
    free_count = getattr(count_res, "count", 0) or 0

    if free_count < 1:
        sb.table("trips").update({"is_free_readable": True}).eq("id", trip["id"]).eq(
            "user_id", user_id
        ).execute()

        # 取り直し（確実に dict を得る）
        refetch = (
            sb.table("trips")
            .select(
                "id,user_id,status,title,generated_text,generated_at,last_material_at,is_free_readable"
            )
            .eq("id", trip["id"])
            .maybe_single()
            .execute()
        )
        trip2 = getattr(refetch, "data", None) or trip
        return True, trip2

    # 4) 無料枠もなく、サブスクもない
    return False, trip


def can_generate_without_stamping(sb: Client, user_id: str, trip: dict) -> bool:
    """
    generate を実行してよいか（刻印はしない）
    許可条件:
      - trip.is_free_readable == True
      - または subscription 有効
      - または free枠が残っている（count < 1）
    """
    if trip.get("is_free_readable") is True:
        return True

    if subscription_is_active(sb, user_id):
        return True

    count_res = (
        sb.table("trips")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .eq("is_free_readable", True)
        .execute()
    )
    free_count = getattr(count_res, "count", 0) or 0
    return free_count < 1


def stamp_free_readable_if_available(sb: Client, user_id: str, trip_id: str) -> None:
    """
    generate 成功後に無料枠を消費（刻印）する。
    - すでにsubscriptionなら刻印不要
    - free枠が残っていれば trips.is_free_readable=true を付ける
    """
    if subscription_is_active(sb, user_id):
        return

    # まだ無料枠が残ってるかカウント（1枠）
    count_res = (
        sb.table("trips")
        .select("id", count="exact")
        .eq("user_id", user_id)
        .eq("is_free_readable", True)
        .execute()
    )
    free_count = getattr(count_res, "count", 0) or 0

    if free_count >= 1:
        return

    # 自分のtripだけ刻印（念のため既にtrueのものは更新しない）
    sb.table("trips").update({"is_free_readable": True}).eq("id", trip_id).eq(
        "user_id", user_id
    ).eq("is_free_readable", False).execute()


# ----------------------------
# .         read
# ----------------------------
@router.get("/{trip_id}/read")
def read_trip(
    trip_id: str,
    current_user=Depends(get_current_user),
    sb: Client = Depends(get_sb),
):
    # 0) current_user の型差を吸収して user_id を統一
    uid = _current_user_id(current_user)
    if not uid:
        raise HTTPException(status_code=401, detail="Unauthorized")

    # 1) trip取得
    try:
        res = (
            sb.table("trips")
            .select(
                "id,user_id,status,title,generated_text,generated_at,"
                "last_material_at,is_free_readable"
            )
            .eq("id", trip_id)
            .maybe_single()
            .execute()
        )
    except Exception:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to fetch trip")

    trip = getattr(res, "data", None)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    # 2) ownerチェック
    if trip.get("user_id") != uid:
        raise HTTPException(status_code=403, detail="Forbidden")

    # 3) /read は課金判定しない（無料枠も消費しない）
    #    生成済みなら text を返す、未生成なら空文字を返す

    # try:
    #   allowed, trip = ensure_access_and_maybe_stamp(sb, uid, trip)
    # except Exception:
    # traceback.print_exc()
    # raise HTTPException(status_code=500, detail="Failed to evaluate access control")

    # 4) stale判定
    g = parse_iso(trip.get("generated_at"))
    m = parse_iso(trip.get("last_material_at"))
    has_updates_since_generated = bool(g and m and m > g)

    return {
        "trip_id": trip.get("id"),
        "status": trip.get("status"),
        "title": trip.get("title"),
        "is_locked": False,
        "text": trip.get("generated_text") or "",
        "generated_at": trip.get("generated_at"),
        "has_updates_since_generated": has_updates_since_generated,
    }
    # - 課金判定・無料枠刻印を全部やめる
    # - 生成済みなら text を返す、未生成なら空文字を返す
    # - has_updates_since_generated はそのまま返す（UI判断に使える）

    # # 5) read は「見れるかどうか」を返すだけ（ロック中も 200 で返す）
    # if not allowed:
    #     return {
    #         "trip_id": trip.get("id"),
    #         "status": trip.get("status"),
    #         "title": trip.get("title"),
    #         "is_locked": False,  # readはロックしない方針
    #         "text": trip.get("generated_text") or "",
    #         "generated_at": trip.get("generated_at"),
    #         "has_updates_since_generated": has_updates_since_generated,
    #     }

    # # 6) ロック解除
    # return {
    #     "trip_id": trip.get("id"),
    #     "status": trip.get("status"),
    #     "title": trip.get("title"),
    #     "is_locked": False,
    #     "text": trip.get("generated_text") or "",
    #     "generated_at": trip.get("generated_at"),
    #     "has_updates_since_generated": has_updates_since_generated,
    # }


# ----------------------------
# Generate
# ----------------------------
@router.post("/{trip_id}/generate")
def generate_trip(
    trip_id: str,
    current_user=Depends(get_current_user),
    sb: Client = Depends(get_sb),
):
    # 0) current_user の型差を吸収して user_id を統一（readと同じ）
    uid = _current_user_id(current_user)
    if not uid:
        raise HTTPException(status_code=401, detail="Unauthorized")

    # 1) trip取得
    try:
        res = (
            sb.table("trips")
            .select(
                "id,user_id,status,title,generated_text,generated_at,last_material_at,is_free_readable"
            )
            .eq("id", trip_id)
            .maybe_single()
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to fetch trip")

    trip = getattr(res, "data", None)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    # 2) ownerチェック
    if trip.get("user_id") != uid:
        raise HTTPException(status_code=403, detail="Forbidden")

    # 3) generate の許可判定（ここでは刻印しない）
    try:
        allowed = can_generate_without_stamping(sb, uid, trip)
    except Exception:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to evaluate access control")

    if not allowed:
        raise HTTPException(status_code=402, detail="Subscription required")

    # 4) MVP: archivedのみ
    if trip.get("status") != "archived":
        raise HTTPException(
            status_code=409, detail="Trip must be archived to generate (MVP policy)"
        )

    # 5) pins取得
    try:
        pins_res = (
            sb.table("pins")
            .select(
                "order_index,occurred_at,created_at,day_index,time_bucket,one_liner,location_name,photo_url"
            )
            .eq("trip_id", trip_id)
            .order("order_index", desc=False, nullsfirst=False)
            .order("occurred_at", desc=False, nullsfirst=False)
            .order("created_at", desc=False, nullsfirst=False)
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to fetch pins")

    pins = getattr(pins_res, "data", None) or []

    # ✅ ここで LLMValidationError を捕まえて 422 で返す
    try:
        generated_text = generate_from_trip_data(trip, pins)
    except LLMValidationError as e:
        # 必要ならログにも出す（デバッグ用）
        traceback.print_exc()
        print("LLM violations:", e.violations)
        print("LLM last_text preview:", (e.last_text or "")[:800])

        raise HTTPException(
            status_code=422,
            detail={
                "message": "LLM output violated constraints",
                "violations": e.violations,
                # フロントで確認しやすいようにプレビューだけ返す（不要なら消してOK）
                "last_text_preview": (e.last_text or "")[:800],
            },
        )

    generated_at = _now_iso()

    # pins = getattr(pins_res, "data", None) or []
    # generated_text = generate_from_trip_data(trip, pins)
    # # 下記、上記へ差しかえ2/18さいとみ
    # # generated_text = f"Dummy summary for trip {trip_id} ({len(pins)} pins)"
    # generated_at = _now_iso()

    # 6) 保存
    try:
        sb.table("trips").update(
            {"generated_text": generated_text, "generated_at": generated_at}
        ).eq("id", trip_id).eq("user_id", uid).execute()
    except Exception:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to save generated text")

    # 保存が成功した後に無料枠を消費（刻印）する
    try:
        stamp_free_readable_if_available(sb, uid, trip_id)
    except Exception:
        # ここは生成自体は成功しているので、刻印失敗で全体を失敗にしない方針
        # （必要ならログだけ）
        traceback.print_exc()

    return {
        "trip_id": trip_id,
        "generated_at": generated_at,
        "generated_text": generated_text,
    }

    # 下記、上記へ差し替え2/18さいとみ
    # try:
    #     upd = (
    #         sb.table("trips")
    #         .update({"generated_text": generated_text, "generated_at": generated_at})
    #         .eq("id", trip_id)
    #         .eq("user_id", current_user["id"])
    #         .select("id,generated_text,generated_at")
    #         .maybe_single()
    #         .execute()
    #     )
    # except Exception:
    #     raise HTTPException(status_code=500, detail="Failed to save generated text")

    # saved = getattr(upd, "data", None) or {}
    # return {
    #     "trip_id": saved.get("id") or trip_id,
    #     "generated_at": saved.get("generated_at") or generated_at,
    #     "generated_text": saved.get("generated_text") or generated_text,
    # }


# ----------------------------
#        regenerate
# ----------------------------
# regenerateはサブスク必須とする。


@router.post("/{trip_id}/regenerate")
def regenerate_trip(
    trip_id: str,
    current_user=Depends(get_current_user),
    sb: Client = Depends(get_sb),
):
    # 0) current_user の型差を吸収して user_id を統一（read/generateと同じ）
    uid = _current_user_id(current_user)
    if not uid:
        raise HTTPException(status_code=401, detail="Unauthorized")

    # 1) trip取得
    try:
        res = (
            sb.table("trips")
            .select(
                "id,user_id,status,title,generated_text,generated_at,last_material_at,is_free_readable"
            )
            .eq("id", trip_id)
            .maybe_single()
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to fetch trip")

    trip = getattr(res, "data", None)
    if not trip:
        raise HTTPException(status_code=404, detail="Trip not found")

    # 2) ownerチェック
    if trip.get("user_id") != uid:
        raise HTTPException(status_code=403, detail="Forbidden")

    # 3) regenerate はサブスク必須（無料枠では不可）
    try:
        if not subscription_is_active(sb, uid):
            raise HTTPException(status_code=402, detail="Subscription required")
    except HTTPException:
        raise
    except Exception:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail="Failed to evaluate subscription")

    # 4) MVP: archivedのみ
    if trip.get("status") != "archived":
        raise HTTPException(
            status_code=409, detail="Trip must be archived to regenerate (MVP policy)"
        )

    # 5) pins取得
    try:
        pins_res = (
            sb.table("pins")
            # 生成側が必要なものだけ + 並び順用カラム
            .select(
                "order_index,occurred_at,created_at,day_index,time_bucket,one_liner"
            )
            .eq("trip_id", trip_id)
            # 仕様: order_index優先 → occurred_at → created_at
            .order("order_index", desc=False, nullsfirst=False)
            .order("occurred_at", desc=False, nullsfirst=False)
            .order("created_at", desc=False, nullsfirst=False)
            .execute()
        )
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to fetch pins")

    pins = getattr(pins_res, "data", None) or []
    generated_text = generate_from_trip_data(trip, pins)
    generated_at = _now_iso()

    # 6) 保存（uidでも絞る）
    try:
        upd = (
            sb.table("trips")
            .update({"generated_text": generated_text, "generated_at": generated_at})
            .eq("id", trip_id)
            .eq("user_id", uid)
            .execute()
        )
        if not getattr(upd, "data", None):
            raise HTTPException(status_code=500, detail="Update failed")
    except Exception:
        raise HTTPException(status_code=500, detail="Failed to save generated text")

    return {
        "trip_id": trip_id,
        "generated_at": generated_at,
        "generated_text": generated_text,
    }
    # 下記、上記へ差し替え2/18さいとみ(saved =は削除)
    # saved = getattr(upd, "data", None) or {}
    # return {
    #     "trip_id": saved.get("id") or trip_id,
    #     "generated_at": saved.get("generated_at") or generated_at,
    #     "generated_text": saved.get("generated_text") or generated_text,
    # }
