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
https://github.com/stripe/stripe-cli/releases
これをダウンロード　stripe_X.X.X_windows_x86_64.zip
                    stripe_X.X.X_mac_x86_64.tar.gz
                    stripe_X.X.X_mac_arm64.tar.gz
zip をダウンロード → 解凍 → PATHを通す(triplogue直下にファイルを置く)

## インストール確認
stripe --version

## Stripe にログイン
stripe login　←ターミナル
ブラウザが開きます。
「Allow access」を押す。
成功すると：
You are now logged in as ...と表示されます。

## Webhook転送を開始
stripe listen --forward-to localhost:8000/api/stripe/webhook　←ターミナル
成功すると
Ready! Your webhook signing secret is:
whsec_xxxxxxxxxxxxxxxxx　表示されます。
自分の backend/.env に入れます
STRIPE_WEBHOOK_SECRET=whsec_xxxxx

## バックエンド再起動
docker compose down
docker compose up --build

ターミナルはC:\TeamB_Triplogue\triplogue\backendで行って下さい

# Mac・Homebrewあり
インストール
手順（Mac・Homebrewあり）
① インストール
brew install stripe/stripe-cli/stripe

少し待てば完了します。

② インストール確認
stripe --version

バージョンが表示されれば成功です。

③ Stripe にログイン
stripe login

ブラウザが開く

「Allow access」を押す

ターミナルに

You are now logged in as ...

と出ればOK

④ Webhook転送開始（重要）

FastAPI が起動している状態で：

stripe listen --forward-to localhost:8000/api/stripe/webhook

成功すると：

Ready! Your webhook signing secret is:
whsec_xxxxxxxxx

この whsec_ を

triplogue/backend/.env

の

STRIPE_WEBHOOK_SECRET=

に入れます。



