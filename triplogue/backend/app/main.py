from dotenv import load_dotenv
import os

from fastapi import FastAPI, HTTPException, Header, Depends
from pydantic import BaseModel, Field
from supabase import create_client
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.openapi.utils import get_openapi


security = HTTPBearer()

load_dotenv()

app = FastAPI()

# Supabase（サーバ専用キー）
sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])

@app.get("/health")
def health():
    return {"status": "ok"}

class TripCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)


def get_user_id_from_bearer(authorization: str | None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token")
    token = authorization.removeprefix("Bearer ").strip()

    try:
        user = sb.auth.get_user(token).user
        if not user or not user.id:
            raise HTTPException(status_code=401, detail="Invalid token")
        return user.id
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")


@app.post("/api/trips")
def create_trip(payload: TripCreate):
    # 開発中の暫定: user_id固定（あとでBearer認証に戻す）
    user_id = "00000000-0000-0000-0000-000000000000"

    res = sb.table("trips").insert({"user_id": user_id, "title": payload.title}).execute()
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

    # 🔒 SwaggerのAuthorizeを出すための定義
    openapi_schema.setdefault("components", {}).setdefault("securitySchemes", {})
    openapi_schema["components"]["securitySchemes"]["bearerAuth"] = {
        "type": "http",
        "scheme": "bearer",
        "bearerFormat": "JWT",
    }

    # 全APIにデフォルトでBearerを適用（必要なら後で外せる）
    openapi_schema["security"] = [{"bearerAuth": []}]

    app.openapi_schema = openapi_schema
    return app.openapi_schema

app.openapi = custom_openapi

