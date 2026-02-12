from fastapi import APIRouter, Depends
from deps.auth import get_current_user

router = APIRouter()

@router.get("/api/me")
def get_me(current_user = Depends(get_current_user)): #
    return {
        "id": current_user.id,
        "email": current_user.email
    }
