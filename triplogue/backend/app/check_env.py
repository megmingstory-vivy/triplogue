import os

from dotenv import load_dotenv

load_dotenv()

print("SUPABASE_URL:", "OK" if os.getenv("SUPABASE_URL") else "MISSING")
print(
    "SUPABASE_SERVICE_ROLE_KEY:",
    "OK" if os.getenv("SUPABASE_SERVICE_ROLE_KEY") else "MISSING",
)
