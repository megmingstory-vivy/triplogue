# 追記
環境変数の設定
back/.env を作成します。

# Supabase からキーを取得する手順

Supabase にログインして、対象プロジェクトを開く。
https://supabase.com/dashboard/project/orhizmeassjmekdochze

## Project URL をコピーする
Project Settings → Date API
Project URL をコピー

## API Keys 画面を開く
Project Settings → API Keys
Publishable key をコピー
Secret keys をコピー

## コピーした値の貼り付け先
front側 .env.local
NEXT_PUBLIC_SUPABASE_URL = Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY = Publishable key

backend側 .env
SUPABASE_URL = Project URL
SUPABASE_SERVICE_ROLE_KEY = Secret keys

