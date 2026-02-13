from fastapi import APIRouter, Depends

from app.dep.auth import get_current_user

router = APIRouter(prefix="/api", tags=["Auth"])


@router.get("/me")
def get_me(current_user=Depends(get_current_user)):
    return {"id": current_user["id"], "email": current_user.get("email")}

