# システム構成（Triplogue / MVP）

<br>

## 全体像

Triplogueは「旅を読む」体験を提供するために、以下を統合する。

- Next.js（Webアプリ/UI + API Routes）
- Supabase（Auth / DB / Storage）
- OpenAI（文章生成）
- Stripe（サブスク決済・状態管理）

<br>

### 構成図（論理）

```mermaid
flowchart TB
  subgraph Client["Client"]
    U[User]
    UI["Next.js App\n(UI)"]
    MAPS["Google Maps JS API\n(表示/操作)"]
    U --> UI
    UI --> MAPS
  end

  subgraph Server["Server"]
    API["Next.js API Routes\n(/api/*)"]
  end

  subgraph Platform["Platform / External Services"]
    AUTH["Supabase Auth\n(JWT検証)"]
    DB["Supabase DB\n(PostgreSQL)"]
    ST["Supabase Storage\n(photos)"]
    OAI["OpenAI API\n(文章生成)"]
    STRIPE["Stripe API\n(決済/状態)"]
  end

  UI -->|HTTP| API

  API -->|Auth| AUTH
  API -->|Read/Write| DB
  API -->|Upload/Fetch| ST
  API -->|Generate| OAI
  API -->|Status| STRIPE
  STRIPE -->|Sync| DB
```

<br>

## データの中心

データの中心は `trips`

- trips: 旅のメタ情報 + generated_text
- pins: 体験単位
- photos: pinに紐づく素材
- subscriptions: サブスク状態

<br>

## ユーザーフローとシステム処理

Triplogue の主要なユーザー操作と、システム内部の処理フロー

### Overview

```mermaid
flowchart LR

UI[Next.js UI]

API[API Routes]

DB[(Supabase DB)]

ST[(Storage)]

AI[OpenAI]

UI --> API
API --> DB
API --> ST
API --> AI
```

### 1. アプリ起動（ログイン確認）

1. UI が `GET /api/me` を呼ぶ
2. API が Supabase Auth を使って JWT を検証
3. ログインユーザー情報を返す

```

UI → /api/me → Supabase Auth

```

---

### 2. 旅の開始

1. UI が `POST /api/trips` を呼ぶ
2. API が active な trip を確認

- 存在すれば既存 trip を返す
- 存在しなければ新規作成

```

UI → /api/trips → DB(trips)

```

---

### 3. 写真取り込み

ユーザーが写真をまとめて取り込む。

1. UI が `POST /api/trips/:trip_id/photos/import` を呼ぶ
2. API が写真を Supabase Storage に保存
3. EXIF情報を解析
4. pins / photos を DB に保存
5. 作成された pins を返す

```

UI

↓

/photos/import

↓

Storage + DB

```

---

### 4. ピン並び替え

1. UI が `POST /api/trips/:trip_id/pins/:pin_id/move` を呼ぶ
2. API が隣の pin と `order_index` を swap

```

UI → move API → DB(pins)

```

並び順取得:

```

GET /api/trips/:trip_id/pins

order by order_index

```

---

### 5. 旅を終了

1. UI が `POST /api/trips/:trip_id/archive` を呼ぶ
2. trip.status を `archived` に変更

```

UI → archive API → DB(trips)

```

---

### 6. 文章生成（まとめる）

1. UI が `POST /api/trips/:trip_id/generate` を呼ぶ
2. API が以下を判定

- 無料枠未消費
- または subscription_is_active

3. 許可されれば OpenAI に生成依頼
4. `trips.generated_text` を更新

```

UI
↓
generate API
↓
subscription check
↓
OpenAI
↓
DB(trips)

```

---

### 7. 再生成（更新）

1. UI が `POST /api/trips/:trip_id/regenerate` を呼ぶ
2. API がサブスク状態を確認
3. OpenAI に再生成依頼

```

UI → regenerate API → OpenAI → DB

```

---

### 8. 読む

1. UI が `GET /api/trips/:trip_id/read` を呼ぶ
2. API が `generated_text` を返す

```

UI → read API → DB(trips)

```

※読む操作は課金制限なし

<br>

---

### 関連ドキュメント

詳細仕様は以下を参照。

- [API Specification](./api-spec.md)
- [Database Schema](./db-schema.md)
- [Subscription Control](./subscription-control.md)
