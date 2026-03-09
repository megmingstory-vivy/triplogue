# サブスク制御仕様（MVP）

<br>

## 概要

- 無料で「1旅」だけ文章生成（generate）可能
- 再生成（regenerate）はサブスク加入者のみ許可
- 生成済み文章の読み返し（read）は常に可能

<br>

## 用語と前提

### trips.is_free_readable

`is_free_readable = true` は **「この旅は無料枠を消費した（=無料生成を許可して実行済み）」** を表す。

- 無料枠は **ユーザーにつき1旅のみ**
- 無料枠は繰り上がりなし（再付与なし）
- 無料枠を使えるかどうかの判定は「当該ユーザーで is_free_readable=true の旅が既に存在するか」で行う

<br>

## データ構造

### trips

- is_free_readable: boolean
  - 無料枠を消費した旅に刻印する（消費済みフラグ）
  - 旅ごとに保持する（ユーザー単位の消費判定は trips を検索して判断）

<br>

## 判定ロジック

### subscription_is_active

以下の両方を満たすと `true`

- subscriptions.status in ('active','trialing')
- current_period_end > now()

<br>

## エンドポイント制御

### POST /api/trips/:trip_id/generate（初回生成）

許可条件（どちらか）：

1. **当該ユーザーが無料枠未消費**
   - 具体例: `trips` に `user_id = me AND is_free_readable = true` が **存在しない**
   - 許可された場合、この generate 実行時に `trip.is_free_readable = true` をセットする（無料枠消費）
2. `subscription_is_active = true`

それ以外は `402 Payment Required`

MVP制約：

- `trip.status = archived` のみ許可

````
エラー例：
```json
{ "error": "payment_required", "reason": "subscription_required" }
````

---

<br>

### POST /api/trips/:trip_id/regenerate（再生成）

許可条件：

- `subscription_is_active = true`

未加入は常に `402 Payment Required`

MVP制約：

- `trip.status = archived` のみ許可

エラー例：

```
{ "error":"payment_required", "reason":"subscription_required" }
```

---

<br>

### GET /api/trips/:trip_id/read

読むモード用データ（MVPでは read 自体は常に許可）

- 成功: `200 OK`

Response例:

```json
{
  "trip": { "id": "uuid", "title": "string | null" },
  "generated_text": "string | null"
}
```

<br>

### POST /api/trips/:trip_id/generate

初回生成（まとめる）

- 許可条件:
  - 「無料枠未消費」または「subscription_is_active=true」
- MVP制約:
  - `trip.status = archived` のみ許可
- 未許可: `402 Payment Required`

Response例:

```
{
  "generated_text":"string",
  "generated_at":"string(ISO)"
}
```

<br>

### POST /api/trips/:trip_id/regenerate

更新する（新規素材を含めて再生成）

- 許可条件:
  - `subscription_is_active=true` のみ
- MVP制約:
  - `trip.status = archived` のみ許可
- 未許可: `402 Payment Required`

Response例:

```
{
  "generated_text":"string",
  "generated_at":"string(ISO)"
}
```

エラー例（共通）:

```
{ "error":"payment_required", "reason":"subscription_required" }
```

---

<br>

### GET /api/subscription/status

`subscription_is_active` を返す（UIのロック表示に使用）

Response例:

```json
{
  "subscription_is_active": true
}

---
```
