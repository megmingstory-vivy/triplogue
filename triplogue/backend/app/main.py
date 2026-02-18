# app/main.py
import os

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException

# ============================================================================
# 2/16追記さいとみ地図
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from pydantic import BaseModel, Field
from supabase import create_client

from app.dep.auth import get_current_user

# ====== ★2/14追記: photos_import を読み込む（importだけならこの位置でOK） ======
# ストライプ関連
from app.routers import (
    photos_import,
    pins,
    stripe_webhook,
    trip_pins,
    trips,
)
from app.routers.me import router as me_router

load_dotenv()

app = FastAPI()

# 2/16追記さいとみ地図
# 2/17 ayaka追記
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Supabase（サーバ専用キー）
sb = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_ROLE_KEY"],
)

# trips router に sb を渡す
trips.set_supabase_client(sb)

# すべてsbに統一2/16さいとみ
pins.set_supabase_client(sb)
trip_pins.set_supabase_client(sb)

# ====== ★2/14追記: photos_import にも sb を渡す（sb定義の「後」に置く） ======
photos_import.set_supabase_client(sb)
# ============================================================================


# ルーター登録
app.include_router(trip_pins.router)
app.include_router(me_router)
app.include_router(trips.router)
app.include_router(pins.router)
app.include_router(stripe_webhook.router)
# ====== ★2/14追記: photos_import の router 登録（app定義の「後」に置く） ======
app.include_router(photos_import.router)
# ============================================================================


@app.get("/health")
def health():
    return {"status": "ok"}


class TripCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)


@app.post("/api/trips")
def create_trip(payload: TripCreate, user=Depends(get_current_user)):
    user_id = user["id"]

    res = (
        sb.table("trips").insert({"user_id": user_id, "title": payload.title}).execute()
    )
    if not res.data:
        raise HTTPException(status_code=500, detail="Insert failed")

    return res.data[0]


def custom_openapi():
    if app.openapi_schema:
        return app.openapi_schema

    openapi_schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes,
    )

    openapi_schema.setdefault("components", {}).setdefault("securitySchemes", {})
    openapi_schema["components"]["securitySchemes"]["bearerAuth"] = {
        "type": "http",
        "scheme": "bearer",
        "bearerFormat": "JWT",
    }
    openapi_schema["security"] = [{"bearerAuth": []}]

    app.openapi_schema = openapi_schema
    return app.openapi_schema


app.openapi = custom_openapi
