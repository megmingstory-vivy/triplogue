# API設計書（Triplogue / MVP）

<br>

## 共通方針

- ベースパス: `/api`
- 認証: Supabase Auth（JWT）
- すべてのエンドポイントで「ログイン済みか」を検証する
  - 未ログイン: `401 Unauthorized`
- レスポンスは原則JSON
- エラー形式（統一）
  - `{ "error": "message" }`

## 認証・ユーザー

### GET /api/me

ログイン中ユーザー確認（アプリ起動時に叩く想定）

- 目的: JWT検証 / 「その人が本当にログイン済みか確認」
- 成功: `200 OK`
- 未ログイン: `401 Unauthorized`

Response例:

```json
{
  "user": {
    "id": "uuid",
    "email": "example@example.com"
  }
}
```

<br>

## Trips

### GET /api/trips

Trip一覧カードを作るのに必要な情報を返す

- 成功: `200 OK`

Response例:

```
{
  "trips": [
    {
      "id":"uuid",
      "status":"active",
      "title":"string | null",
      "generated_at":"string | null",
      "has_generated_text":true,
      "has_updates_since_generated":false
    }
  ]
}
```

<br>

### POST /api/trips

新しい旅をはじめる。activeがあればそれを返し、なければ新規作成（UIが単純）

- 成功: `200 OK`（既存返却）または `201 Created`（新規作成）
  - ※運用としてはどちらかに寄せてもOK。MVPは `200` で統一でも十分。

Request例:

```
{
  "title":"string | null"
}
```

Response: `GET /api/trips` と同等のTrip情報

<br>

### GET /api/trips/:trip_id

地図 + ピン一覧の初期表示に必要なTrip情報

- 成功: `200 OK`
- 存在しない/権限なし: `404 Not Found`（または `403 Forbidden`）

<br>

### PATCH /api/trips/:trip_id

Trip情報更新（※title編集がMVP外なら使用しない）

Request例:

```
{
  "title":"string | null"
}
```

<br>

### POST /api/trips/:trip_id/archive

`status=archived` にする（旅終了）

- 成功: `200 OK`

Response例:

```
{ "ok":true }
```

<br>

### GET /api/trips/active

activeがあれば返す、なければ `null`（または `204 No Content`）

- 推奨: `200 OK` + `{ "trip": null }` に統一（フロントが楽）
- 代替: `204 No Content`

Response例:

```
{ "trip":null }
```

<br>

## Pins

### GET /api/trips/:trip_id/pins

ソート済み pins を返す

- 成功: `200 OK`
- ソート規則:
  - 一度でも並べ替えを行ったtripは、全pinに `order_index` を付与
  - GETは `order_index asc` で返す
  - 新規pinは `order_index = max + 1` で末尾

Response例:

```
{
  "pins": [
    {
      "id":"uuid",
      "lat":35.0,
      "lng":139.0,
      "place_name":"string | null",
      "note":"string | null",
      "order_index":1
    }
  ]
}
```

<br>

### POST /api/trips/:trip_id/pins

ピンの手動追加（写真なしでもありでも）

Request例:

```
{
  "lat":35.0,
  "lng":139.0,
  "place_name":"string | null",
  "note":"string | null"
}
```

<br>

### PATCH /api/pins/:pin_id

ひとことなどを編集

Request例:

```
{
  "place_name":"string | null",
  "note":"string | null"
}
```

<br>

### POST /api/trips/:trip_id/pins/:pin_id/move

ピンの並べ替え（隣と `order_index` を入れ替える方式）

Body:

- `{ "direction": "left" }` or `{ "direction": "right" }`

ルール:

- left: 1つ前（order_index小さくする方向）
- right: 1つ後ろ（order_index大きくする方向）
- 実装: 隣のピンと `order_index` を入れ替え（重複しない、安全）

Response例:

```
{ "ok":true }
```

<br>

### DELETE /api/pins/:pin_id

（MVP外なら不要）

<br>

## Photos（まとめて取り込み）

### POST /api/trips/:trip_id/photos/import

写真配列を取り込み → pin一括生成

- 目的:
  - Storageへ保存
  - EXIF抽出
  - pins生成（必要なら）
- 成功: `200 OK`（または `201 Created`）

Response例:

```
{
  "photos": [],
  "pins": []
}
```

<br>

## Reading / Generate（読む）

> 課金/権限制御は [サブスク制御仕様](./subscription-control.md) に準拠する

<br>

## Subscription（決済/ロック用）

> 判定ロジックは [サブスク制御仕様](./subscription-control.md) に準拠する
