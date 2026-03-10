# Reading / Generate API仕様

このAPIは、Tripに記録されたPinをもとに  
**旅の文章を生成して読むためのAPI**です。

Triplogueでは

・写真  
・位置情報  
・ひとことメモ

といった「断片」を記録し、  
あとから **LLMによって文章としてまとめ直す**ことができます。

---

# 1. 読むモードを取得

## GET /api/trips/{trip_id}/read

### 何をするAPI？

生成された旅の文章を取得します。

このAPIは主に

・読むモード画面  
・旅の振り返り画面

で使用されます。

---

### 認証

必須

ログインしていない場合はアクセスできません。

ヘッダー

```
Authorization: Bearer <access_token>
```

ownerチェック：必須

---

### ロック判定

このAPIは **課金ロックの対象**です。

次のどちらかを満たす場合のみ全文を取得できます。

```
trip.is_free_readable = true
```

または

```
subscription_is_active = true
```

---

### Response（ロック解除）

```json
{
  "trip_id": "uuid",
  "is_locked": false,
  "text": "生成された旅の文章...",
  "has_updates_since_generated": true
}
```

Response（ロック中）

```json
{
  "trip_id": "uuid",
  "is_locked": true,
  "preview_text": "冒頭の文章...",
  "paywall_message": "この先は旅を文章として読み返す体験になります。",
  "cta": "プランを見る"
}
```

# 2. 旅の文章を生成する

## POST /api/trips/{trip_id}/generate

何をするAPI？

Tripに記録されたPinをもとに
旅の文章を生成します。

このAPIは

「まとめる」ボタン

を押したときに呼ばれます。

前提条件

通常は

```
trip.status = archived
```

のときに実行します。

（旅が終了したあとに生成）

### 処理の流れ

Tripに属するPinを取得

Pinをソート

LLMに入力

生成された文章を保存

### LLM入力ルール

LLMには主に次の情報を渡します。

day_index

time_bucket

one_liner

### 重要なルール

写真の内容を推測させない

つまり

photo_url

から画像内容を推測するような生成は行いません。

Response例

```json
{
  "trip_id": "uuid",
  "generated_at": "2026-02-09T01:00:00Z",
  "generated_text": "生成された文章..."
}
```

# 3. 文章を更新する

## POST /api/trips/{trip_id}/regenerate

何をするAPI？

新しく追加されたPinを含めて
文章を再生成します。

このAPIは

「更新する」ボタン

を押したときに呼ばれます。

### generate との違い

API 動作
generate 初回生成
regenerate 既存文章を上書き
処理

最新のPinを取得

ソート

LLM生成

generated_text を上書き

Response例

```json
{
  "trip_id": "uuid",
  "generated_at": "2026-02-10T02:00:00Z",
  "generated_text": "更新された文章..."
}
```

### このAPIの役割

Triplogueでは

記録 → 断片
生成 → 文章

という構造になっています。

ユーザーは

写真やメモを記録する

旅を終了する

文章として読み返す

という流れで旅を振り返ることができます。
