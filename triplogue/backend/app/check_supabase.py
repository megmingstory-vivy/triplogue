import os

from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])

# なるべく安全な軽いクエリ：tripsを1件だけ読む（テーブルが無いとエラーになる）
res = sb.table("trips").select("id").limit(1).execute()
print("OK. rows:", len(res.data))
