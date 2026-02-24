# TeamB_Triplogue

Triplogue は、旅の写真・位置情報・メモをもとに

文章として旅を再構成する Web アプリケーションです。

## 必要環境

- Node.js v18+
- npm
- Docker / Docker Compose
- Python 3.9+（pre-commit 用）

<br>

# セットアップ

## 1. リポジトリ取得

```bash
gitclone <repository-url>cd TeamB_Triplogue
```

<br>

# Frontend 起動

```bash
cd frontend
npm install
```

### 環境変数

`frontend/.env.local`

```
NEXT_PUBLIC_SUPABASE_URL=Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=Publishable key
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

### 起動

```bash
npm run dev
```

→ [http://localhost:3000](http://localhost:3000/)

<br>

# Backend 起動

```bash
cd backend
```

### 環境変数

`backend/.env`

```
SUPABASE_URL=Project URL
SUPABASE_SERVICE_ROLE_KEY=Secret key
SUPABASE_ANON_KEY=ANON_KEY
```

### 起動

```bash
docker compose up --build
```

→ http://localhost:8000/docs

<br>

# Code Quality

本プロジェクトでは Ruff + pre-commit を使用しています。

### 初回のみ

Mac:

```bash
python3 -m pip install pre-commit
python3 -m pre_commit install
```

Windows:

```powershell
py-m pip install pre-commit
py-m pre_commit install
```

以降は通常通り `git commit` するだけで自動チェックされます。

<br>

# ブランチ命名規則

```
<type>/<verb-kebab-case>
```

例:

```
feature/login-page
fix/signup-error
chore/add-ruff
```

<br>

## 注意

- `.env` は Git 管理されません
- DB変更は `supabase/migrations` に追加すること
- Supabase Studio から直接変更しない

<br>

## 🔍 Trip Read Page 確認用クエリ

開発中は以下のURLクエリで状態を切り替えできます。

| クエリ        | 意味             |
| ------------- | ---------------- |
| `?sub=1`      | 加入者モード     |
| `?sub=0`      | 未加入モード     |
| `?online=0`   | オフライン状態   |
| `?exifless=1` | EXIFなし写真あり |

例：

http://localhost:3000/read/trips/[tripId]?sub=1


# 2/23 stripe使用方法
🪟 Windows の場合
① Stripe CLI ダウンロード

https://github.com/stripe/stripe-cli/releases

stripe_X.X.X_windows_x86_64.zip をダウンロード
解凍して triplogue直下 に置く

例：

C:\TeamB_Triplogue\triplogue\stripe.exe
② インストール確認

⚠ Windowsはこうです：

.\stripe --version

※ stripe --version ではなく . \stripe

③ Stripeログイン
.\stripe login

ブラウザが開く → Allow access
ターミナルに：

Done! The Stripe CLI is configured...

が出ればOK

④ Webhook転送開始（最重要）

⚠ FastAPI（docker）が起動している状態で

.\stripe listen --forward-to localhost:8000/api/stripe/webhook

成功すると：

Ready! Your webhook signing secret is:
whsec_xxxxx
⑤ backend/.env に入れる
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
⑥ backend再起動（必須）
docker compose down
docker compose up --build
🍎 Mac（Homebrewあり）
① インストール
brew install stripe/stripe-cli/stripe
② 確認
stripe --version
③ ログイン
stripe login
④ Webhook転送
stripe listen --forward-to localhost:8000/api/stripe/webhook
⑤ .env に whsec_ を入れる
⑥ backend再起動
🔥 超重要な注意
1️⃣ stripe listen は毎回起動が必要

止めるとWebhookは来ません。
成功すると：

Ready! Your webhook signing secret is:
whsec_xxxxxxxxx

この whsec_ を

triplogue/backend/.env の

STRIPE_WEBHOOK_SECRET=

に入れます。

2️⃣ チーム全員が自分のPCで listen を起動する

whsec_ は各自違います。

3️⃣ 共有するのはこの3つ
STRIPE_SECRET_KEY
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
STRIPE_PRICE_ID