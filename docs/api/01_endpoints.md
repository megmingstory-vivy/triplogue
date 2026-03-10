# エンドポイント一覧（Endpoints）

このページでは、Triplogueで使用するAPIエンドポイントを一覧でまとめています。

詳細な仕様は、それぞれのドキュメントを参照してください。

---

# Auth

ログイン状態の確認を行うAPIです。

| Method | Endpoint | 説明                     |
| ------ | -------- | ------------------------ |
| GET    | /api/me  | ログイン中ユーザーを取得 |

---

# Trips

旅そのものに関するAPIです。

| Method | Endpoint                     | 説明             |
| ------ | ---------------------------- | ---------------- |
| GET    | /api/trips                   | 旅一覧を取得     |
| POST   | /api/trips                   | 新しい旅を開始   |
| GET    | /api/trips/{trip_id}         | 旅の詳細を取得   |
| PATCH  | /api/trips/{trip_id}         | 旅情報の更新     |
| POST   | /api/trips/{trip_id}/archive | 旅を終了         |
| GET    | /api/trips/active            | 進行中の旅を取得 |

詳細  
→ `02_trips.md`

---

# Pins

旅の中の出来事（Pin）に関するAPIです。

| Method | Endpoint                  | 説明          |
| ------ | ------------------------- | ------------- |
| GET    | /api/trips/{trip_id}/pins | Pin一覧を取得 |
| POST   | /api/trips/{trip_id}/pins | Pinを作成     |
| PATCH  | /api/pins/{pin_id}        | Pinを編集     |
| DELETE | /api/pins/{pin_id}        | Pinを削除     |
| POST   | /api/pins/{pin_id}/move   | Pinの順序変更 |

詳細  
→ `03_pins.md`

---

# Photos

写真の一括取り込みに関するAPIです。

| Method | Endpoint                           | 説明                    |
| ------ | ---------------------------------- | ----------------------- |
| POST   | /api/trips/{trip_id}/photos/import | 写真を取り込みPinを生成 |

詳細  
→ `04_photos.md`

---

# Reading / Generate

旅の文章生成に関するAPIです。

| Method | Endpoint                        | 説明                 |
| ------ | ------------------------------- | -------------------- |
| GET    | /api/trips/{trip_id}/read       | 生成された文章を取得 |
| POST   | /api/trips/{trip_id}/generate   | 文章を生成           |
| POST   | /api/trips/{trip_id}/regenerate | 文章を再生成         |

詳細  
→ `05_reading_generate.md`

---

# Subscription

サブスクリプション状態を確認するAPIです。

| Method | Endpoint                   | 説明                             |
| ------ | -------------------------- | -------------------------------- |
| GET    | /api/subscription/status   | サブスク状態を取得               |
| POST   | /api/subscription/checkout | Stripe Checkout セッションを作成 |

詳細  
→ `06_subscription.md`

---

# Stripe

Stripeとの連携に関するAPIです。

| Method | Endpoint            | 説明                              |
| ------ | ------------------- | --------------------------------- |
| POST   | /api/stripe/webhook | StripeからのWebhook通知を受け取る |
