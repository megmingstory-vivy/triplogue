# Triplogue

Triplogue は、旅の **写真・位置情報・メモ** をもとに
**旅を文章として再構成する Web アプリケーション**です。

旅を「記録する」のではなく
**あとから「読む」体験を提供すること**を目的としています。

<br>

## 📷 Demo

Triplogue の主要画面

| Login                                         | Top                                         |
| --------------------------------------------- | ------------------------------------------- |
| <img src="docs/images/login.png" width="400"> | <img src="docs/images/top.png" width="400"> |

| Trips                                         | Plan                                         |
| --------------------------------------------- | -------------------------------------------- |
| <img src="docs/images/trips.png" width="400"> | <img src="docs/images/plan.png" width="400"> |

| Photo Import                                         | Pin Edit                                         |
| ---------------------------------------------------- | ------------------------------------------------ |
| <img src="docs/images/photo_import.png" width="400"> | <img src="docs/images/pin_edit.png" width="400"> |

| Trip Edit                                         | Read                                         |
| ------------------------------------------------- | -------------------------------------------- |
| <img src="docs/images/trip_edit.png" width="400"> | <img src="docs/images/read.png" width="400"> |

<br>

## 🏗 System Architecture

```mermaid
flowchart LR
  User --> NextJS["Next.js (Frontend)"]
  NextJS --> API["Next.js API Routes"]

  API --> SupabaseDB["Supabase DB"]
  API --> Storage["Supabase Storage"]
  API --> Auth["Supabase Auth"]

  API --> OpenAI["OpenAI API"]
  API --> Stripe["Stripe API"]

  NextJS --> Maps["Google Maps API"]
```

Triplogueは以下の構成で動作します。

- **Next.js**
  UI + API Routes
- **Supabase**
  - Auth
  - PostgreSQL
  - Storage
- **OpenAI**
  - 旅文章生成
- **Stripe**
  - サブスクリプション管理

  <br>

## 📚 Documentation

詳細設計は `docs/` にまとめています。

👉🏻 **[Docs Index](docs/README.md)**

<br>

**主要ドキュメント**

| Document                                                          | Description          |
| ----------------------------------------------------------------- | -------------------- |
| [Concept](docs/product/concept.md)                                | プロダクトコンセプト |
| [User Flow](docs/product/user-flow.md)                            | ユーザー体験         |
| [System Architecture](docs/architecture/system-architecture.md)   | システム構成         |
| [Tech Stack](docs/architecture/tech-stack.md)                     | 使用技術             |
| [Data Model](docs/architecture/data-model.md)                     | ドメインモデル       |
| [API Specification](docs/architecture/api-spec.md)                | API設計              |
| [Database Schema](docs/architecture/db-schema.md)                 | DB設計               |
| [Subscription Control](docs/architecture/subscription-control.md) | 課金仕様             |

<br>

## 🧩 Tech Stack

### Frontend

- Next.js
- TypeScript

### Backend

- FastAPI

### Platform

- Supabase (Auth / PostgreSQL / Storage)

### External Services

- Stripe (Subscription)
- OpenAI API (文章生成)
- Google Maps API

<br>

👉🏻 詳細はこちら: [Tech Stack](docs/architecture/tech-stack.md)
<br>

## 📁 Project Structure

```text
TeamB_Triplogue
│
├ frontend
│   └ Next.js application
│
├ backend
│   └ FastAPI server
│
├ docs
│   ├ product
│   │   ├ concept.md
│   │   └ user-flow.md
│   │
│   ├ architecture
│   │   ├ system-architecture.md
│   │   ├ tech-stack.md
│   │   ├ data-model.md
│   │   ├ project-structure.md
│   │   ├ api-spec.md
│   │   ├ db-schema.md
│   │   └ subscription-control.md
│   │
│   └ development
│       └ github-workflow.md
│
├ adr
│
└ README.md
```

<br>

## ⚙️ Requirements

- Node.js v18+
- npm
- Docker / Docker Compose
- Python 3.9+（pre-commit 用）

<br>

## 🚀 Setup

### 1. Clone Repository

```bash
git clone <repository-url>
cd TeamB_Triplogue
```

<br>

## Frontend

```
cd frontend
npm install
```

### Environment Variables

`frontend/.env.local`

```
NEXT_PUBLIC_SUPABASE_URL=Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=Publishable key
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

### Start

```
npm run dev
```

→ [http://localhost:3000](http://localhost:3000/)

<br>

## Backend

```
cd backend
```

### Environment Variables

`backend/.env`

```
SUPABASE_URL=Project URL
SUPABASE_SERVICE_ROLE_KEY=Secret key
SUPABASE_ANON_KEY=ANON_KEY
```

### Start

```
docker compose up　--build
```

→ http://localhost:8000/docs

<br>

## 🔍 Development Utilities

### Trip Read Page Query Parameters

開発用に状態を切り替えるクエリ。

| Query         | Meaning      |
| ------------- | ------------ |
| `?sub=1`      | 加入者モード |
| `?sub=0`      | 未加入モード |
| `?online=0`   | オフライン   |
| `?exifless=1` | EXIFなし写真 |

Example

```
http://localhost:3000/read/trips/[tripId]?sub=1
```

<br>

## 🧹 Code Quality

本プロジェクトでは **Ruff + pre-commit** を使用しています。

### 初回セットアップ

**Mac**

```
python3　-m pip install pre-commit
python3　-m pre_commit install
```

**Windows**

```
py　-m　pip　install　pre-commit
py　-m　pre_commit　install
```

以降は `git commit` 時に自動チェックされます。

<br>

## 🌿 Branch Naming

```
<type>/<verb-kebab-case>
```

Example

```
feature/login-page
fix/signup-error
chore/add-ruff
```

<br>

## ⚠️ Notes

- `.env` は Git 管理されません
- DB変更は `supabase/migrations` に追加すること
- Supabase Studio から直接変更しないこと

<br>

## 💳 Stripe CLI Setup

### Windows

1. Stripe CLI ダウンロード

   https://github.com/stripe/stripe-cli/releases

2. 確認

```
.\stripe--version
```

1. ログイン

```
.\stripelogin
```

1. Webhook転送

```
.\stripelisten--forward-tolocalhost:8000/api/stripe/webhook
```

1. `backend/.env` に追加

```
STRIPE_WEBHOOK_SECRET=whsec_xxxxx
```

1. backend再起動

```
docker compose down
docker compose up --build
```

<br>

### Mac

インストール

```
brew install stripe/stripe-cli/stripe
```

確認

```
stripe--version
```

ログイン

```
stripe login
```

Webhook

```
stripe listen--forward-to localhost:8000/api/stripe/webhook
```

<br>

## ❗️ Important

Stripe webhook は **毎回起動が必要**です。

```
stripe listen --forward-to localhost:8000/api/stripe/webhook
```

表示される

```
whsec_xxxxx
```

を `.env` に設定します。

<br>

## 🔑 Shared Environment Variables

チームで共有するキー

```
STRIPE_SECRET_KEY
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
STRIPE_PRICE_ID
```
