import os

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.openapi.utils import get_openapi
from pydantic import BaseModel, Field
from supabase import create_client

from app.dep.auth import get_current_user
from app.routers.me import router as me_router
from app.routers import pins


load_dotenv()

app = FastAPI()

# 必ずapp = FastAPI()でアプリ作成してから作動
app.include_router(pins.router)
app.include_router(me_router)
# Supabase（サーバ専用キー）
sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])


@app.get("/health")
def health():
    return {"status": "ok"}


class TripCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)


# ===== Trips: create (owner: saito) =====
@app.post("/api/trips")
def create_trip(payload: TripCreate, user=Depends(get_current_user)):
    user_id = user["id"]

    res = (
        sb.table("trips").insert({"user_id": user_id, "title": payload.title}).execute()
    )
    if not res.data:
        raise HTTPException(status_code=500, detail="Insert failed")

    return res.data[0]


# ===== End Trips: create =====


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
