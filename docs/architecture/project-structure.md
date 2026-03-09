# ディレクトリ構造

本リポジトリは Frontend（Next.js）/ Backend（FastAPI）/ Supabase（migrations）で構成する。

<br>

## 1. Overview（全体）

本プロジェクトは **Next.js + FastAPI + Supabase** による<br>
フロントエンド / API / データベースの3層構成を採用している。

```text
TeamB_Triplogue/
├─ docs/                      # 設計・運用ドキュメント
├─ triplogue/
│  ├─ frontend/               # Next.js
│  ├─ backend/                # FastAPI
│  └─ supabase/               # Supabase migrations / config
└─ README.md
```

<br>

## 2. Frontend（Next.js）

- ルーティングは `app/` 配下（App Router）
- `(app)`, `(auth)`, `(reader)` は Route Group（URLには出ない）

<br>

### app/（Routing Root）

Next.js App Router のルーティング定義。  
`(app)`, `(auth)`, `(reader)` は **Route Group**（URLには出ない分類用フォルダ）。

```text
app/
├─ layout.tsx                 # 全体レイアウト（全ページ共通）
├─ globals.css                # 全体スタイル
├─ favicon.ico
│
├─ (app)/                     # アプリ本体（ログイン後導線）
│  ├─ layout.tsx              # アプリ本体の共通レイアウト
│  ├─ page.tsx                # "/" ルート（記録/開始の入口）
│  │
│  ├─ plans/page.tsx          # "/plans"（プラン・課金導線など）
│  │
│  ├─ billing/
│  │  ├─ success/page.tsx     # "/billing/success"（Stripe等からの成功リダイレクト）
│  │  └─ cancel/page.tsx      # "/billing/cancel"（キャンセル/失敗時）
│  │
│  └─ trips/
│     ├─ page.tsx             # "/trips"（旅一覧）
│     ├─ TripsClient.tsx      # 旅一覧のクライアントUI
│     └─ [tripId]/edit/
│        ├─ page.tsx          # "/trips/:tripId/edit"（編集ページ）
│        ├─ TripEditClient.tsx# 編集画面のクライアントUI（状態・通信）
│        └─ _components/      # 編集ページ専用コンポーネント群
│           ├─ MapPanel.tsx
│           ├─ PinEditModal.tsx
│           ├─ PinActionMenu.tsx
│           ├─ PinTimeAccordion.tsx
│           ├─ PinsEmptyState.tsx
│           ├─ TripTitleInlineEditor.tsx
│           ├─ ArchiveTripModal.tsx
│           ├─ ConfirmDeleteModal.tsx
│           ├─ pinTimeLabel.ts
│           └─ useModalQueryParam.ts
│
├─ (auth)/                    # 認証系（ログイン前導線）
│  ├─ layout.tsx              # 認証ページ共通レイアウト
│  ├─ _components/AuthBackground.tsx
│  ├─ login/
│  │  ├─ page.tsx             # "/login"
│  │  └─ LoginClient.tsx      # ログインフォーム等のクライアントUI
│  ├─ signup/page.tsx         # "/signup"
│  └─ welcome/
│     ├─ layout.tsx           # "/welcome"配下のレイアウト
│     ├─ page.tsx
│     └─ welcomeClient.tsx
│
└─ (reader)/                  # 読む体験（閲覧専用導線）
   ├─ layout.tsx              # Reader共通レイアウト
   └─ read/trips/[tripId]/
      ├─ page.tsx             # "/read/trips/:tripId"
      └─ ReadTripPage.tsx     # 読むUI（必要ならClient/Serverの役割を注記）

```

### ルール

- `page.tsx`：そのURLのエントリ
- `layout.tsx`：配下に適用されるレイアウト
- `_Client.tsx`：Client Component（UI状態・イベント・fetchなど）
- `_components/`：ページローカルな部品（再利用が増えたら `/components` 側へ昇格）

<br>

## 3. Backend（FastAPI）

バックエンドは FastAPI を採用し、`routers` にAPIエンドポイント、`services` にドメイン処理を分離する。

```
backend/
├─ app/
│  ├─ main.py                 # FastAPI appエントリ（router登録など）
│  ├─ dep/
│  │  └─ auth.py              # 認証依存（JWT等）
│  ├─ routers/                # ルーティング（エンドポイント）
│  │  ├─ trips.py
│  │  ├─ trip_pins.py
│  │  ├─ pins.py
│  │  ├─ photos_import.py
│  │  ├─ trip_generation.py
│  │  ├─ subscription.py
│  │  ├─ stripe_webhook.py
│  │  └─ me.py
│  ├─ services/               # ビジネスロジック
│  │  ├─ trip_service.py
│  │  ├─ subscription.py
│  │  ├─ stripe_service.py
│  │  └─ llm/                 # LLM連携
│  │     ├─ client.py
│  │     ├─ generate_service.py
│  │     └─ prompts.py
│  └─ schemas/                # Pydantic schema（Request/Response）
│
├─ tests/                     # pytest（unit/integration）
├─ Dockerfile
├─ docker-compose.yml
├─ pyproject.toml / requirements.txt
└─ pytest.ini
```

<br>

## 4. Supabase（Database / Storage）

Supabase を利用して **PostgreSQL / Storage / RLS** を管理する。<br>
DBスキーマ変更は **migrationベース**で管理する。

```text
triplogue/supabase/
├─ config.toml                # Supabase CLI設定
└─ migrations/                # DB変更履歴
   ├─ 20260210050353_init_schema.sql
   ├─ ...
   └─ 20260218082419_add_rls_subscriptions.sql
```

### Directory roles

| Path          | Role                |
| ------------- | ------------------- |
| `config.toml` | Supabase CLI の設定 |
| `migrations/` | DBスキーマ変更履歴  |

### Migration examples

| Migration                     | Purpose             |
| ----------------------------- | ------------------- |
| `init_schema`                 | 初期テーブル作成    |
| `add_updated_at_triggers`     | updated_at 自動更新 |
| `add_rls_policies`            | Row Level Security  |
| `add_photos_storage`          | 写真Storage         |
| `add_llm_aggregation`         | LLM生成データ関連   |
| `add_photo_key_w1200_to_pins` | pinsテーブル拡張    |
| `add_location_name_to_pins`   | location name追加   |
| `add_rls_subscriptions`       | subscription RLS    |
