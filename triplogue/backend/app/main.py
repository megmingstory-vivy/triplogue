# backend/app/main.py

from dotenv import load_dotenv
import os

from fastapi import FastAPI
from supabase import create_client
from fastapi.openapi.utils import get_openapi

# ルーターを読み込む
from app.routers import trips

load_dotenv()

app = FastAPI()

# Supabase（サーバ専用キー）
sb = create_client(
    os.environ["SUPABASE_URL"],
    os.environ["SUPABASE_SERVICE_ROLE_KEY"],
)

# ルーター登録
app.include_router(trips.router)


# ===== Health Check =====
@app.get("/health")
def health():
    return {"status": "ok"}


# ===== SwaggerにBearer入力を出す設定 =====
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
