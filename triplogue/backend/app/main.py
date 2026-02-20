import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi
from supabase import create_client

# routers（Supabaseクライアント注入方式 / Stripe関連含む）
from app.routers import (
    photos_import,
    pins,
    stripe_webhook,
    subscription,
    trip_generation,
    trip_pins,
    trips,
)
from app.routers.me import router as me_router

load_dotenv()

app = FastAPI()

# CORS（地図・フロント用）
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

# Supabase（サーバ専用キー / サービスロール）
sb = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_ROLE_KEY"],
)

# sb 注入（各routerへ）
trips.set_supabase_client(sb)
pins.set_supabase_client(sb)
trip_pins.set_supabase_client(sb)
# 2/18追記
trip_generation.set_supabase_client(sb)
photos_import.set_supabase_client(sb)

# ルーター登録
app.include_router(trip_pins.router)
app.include_router(me_router)
app.include_router(trips.router)
app.include_router(pins.router)
# ====== 2/19追記
app.include_router(stripe_webhook.router)
# ====== ★2/14追記: photos_import の router 登録（app定義の「後」に置く） ======
app.include_router(photos_import.router)
# 2/18追記: subscriptionルーターも追加
app.include_router(subscription.router)

# 2/18追記さいとみ
app.include_router(trip_generation.router)


@app.get("/health")
def health():
    return {"status": "ok"}


# ✅ 重要：/api/trips は trips.py に統一（ここには書かない）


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
