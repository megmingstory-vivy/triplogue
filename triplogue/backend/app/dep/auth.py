# authファイルには共通の認証Dependency（get_current_user）をかく
# （APIにきたリクエストが”ログイン済みの人かどうかを確認してユーザー情報を返す共通部品）

import logging
import os

# load_dotenv関係さいとみ下記2行追加
from dotenv import load_dotenv
from fastapi import Header, HTTPException, status
from supabase import create_client

load_dotenv()

logger = logging.getLogger(__name__)

SUPABASE_URL = os.environ.get("SUPABASE_URL")
SUPABASE_ANON_KEY = os.environ.get("SUPABASE_ANON_KEY")

print("=== BACKEND ENV CHECK ===")
print("SUPABASE_URL:", SUPABASE_URL)
print("ANON head:", SUPABASE_ANON_KEY[:20] if SUPABASE_ANON_KEY else None)
print("=========================")


if not SUPABASE_URL or not SUPABASE_ANON_KEY:  # 環境変数がないなら起動時に止める
    raise RuntimeError(
        "SUPABASE_URL / SUPABASE_ANON_KEY is not set in environment variables."
    )

# ここは「anon key の通常クライアント」を1個だけ作る（さいとみ追記）
sb_anon = create_client(SUPABASE_URL, SUPABASE_ANON_KEY)


def _extract_bearer_token(
    authorization: str | None,
) -> str:  # AuthorizationヘッダからBearerトークンを取り出す
    if not authorization:  # もし認証情報がなかったらHTTPExceptionでログインを止める
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,  # ログインして下さいという意味で、401を返す
            detail="Missing Authorization header",  # ディティールは「認証のヘッダーはありません」
        )
    if not authorization.startswith(
        "Bearer "
    ):  # AuthorizationヘッダがBearer方式でなかったら
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header must start with 'Bearer '",
        )
    token = authorization.removeprefix(
        "Bearer "
    ).strip()  # AuthorizationヘッダーからBearer（本人）トークンを取り出したけど
    if not token:
        raise HTTPException(  # トークンが空なら「認証エラー（401）」を返す
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Bearer token is empty",
        )
    return token


# JWTは「本人確認」だけに使うので下記は不要（さいとみ）
# def _supabase_client_as_user(jwt: str): #ログイン済みユーザー本人として Supabase を操作する
#     # ユーザーのJWTを Authorization ヘッダとして付ける
#     return create_client(
#         SUPABASE_URL,
#         SUPABASE_ANON_KEY,
#         options={"global": {"headers": {"Authorization": f"Bearer {jwt}"}}},
#     )#このSupabaseクライアントが送る全リクエストに、ユーザーのJWTをAuthorizationヘッダとして付けてね


def get_current_user(
    authorization: str | None = Header(default=None),
):  # 認証用の共通関数
    """
    この引数で、Authorization: Bearer <access_token(JWT)> を受け取り、
    Supabaseに問い合わせて「そのトークンのユーザー」を取得する。
    """
    jwt = _extract_bearer_token(authorization)
    # sb = _supabase_client_as_user(jwt)

    # 👇 ここに入れる
    print("JWT head:", jwt[:30])
    print("SUPABASE_URL:", SUPABASE_URL)

    try:
        # res = sb.auth.get_user()  # トークンが無効ならここで失敗 or userが取れない
        # ↓こっち方式に変える（トークンを引数で渡す）
        res = sb_anon.auth.get_user(jwt)
    except Exception:
        logger.exception(
            "sb_anon.auth.get_user(jwt) failed"
        )  # ログが出せるように変更（さいとみ）
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token"
        )
        # raise HTTPException(
        #  status_code=status.HTTP_401_UNAUTHORIZED,
        #  detail="Invalid or expired token",)

    # 最後の安全確認＋APIで使いやすい形に整える
    user = getattr(res, "user", None)  # getattr(オブジェクト, "属性名", デフォルト値)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",  # あなたは認証されていませんトークンが無効か、期限切れです
        )

    # API側で使う最小情報を返す（必要に応じて増やしてOK）
    return {
        "id": user.id,
        "email": getattr(user, "email", None),
    }
