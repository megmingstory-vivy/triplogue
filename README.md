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
