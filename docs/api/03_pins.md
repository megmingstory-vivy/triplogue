# Pins API仕様

Pinは「旅の中の1つの出来事」を表します。

例えば

・写真を撮った場所  
・立ち寄ったお店  
・そのときの一言メモ

などをPinとして記録します。

Triplogueでは  
**1つの写真（またはひとこと） = 1つのPin**  
として扱う設計になっています。

---

# 1. ピン一覧を取得する

## GET /api/trips/{trip_id}/pins

### 何をするAPI？

指定したTripに属するPinの一覧を取得します。

このAPIは主に

・地図上のピン表示  
・カルーセルのカード表示

に使用されます。

Pinsは **常にソート済み** の状態で返されます。

ソートルールは

```
00_conventions.md
```

で定義されています。

---

### 認証

必須

ログインしていない場合はアクセスできません。

ヘッダー

```
Authorization: Bearer <access_token>
```

ownerチェック：必須  
課金判定：なし

---

### Response例

```json
{
  "pins": [
    {
      "id": "uuid",
      "trip_id": "uuid",
      "photo_url": "https://...",
      "one_liner": "混んでた",
      "occurred_at": "2025-10-12T03:10:00Z",
      "lat": 35.3,
      "lng": 139.5,
      "order_index": 0,
      "day_index": 1,
      "time_bucket": "morning",
      "created_at": "...",
      "updated_at": "..."
    }
  ]
}
```

# 2. ピンを作成する

## POST /api/trips/{trip_id}/pins

何をするAPI？

新しいPinを作成します。

Pinは

・写真付き
・写真なし

どちらでも作成できます。

### Request例

```json
{
  "photo_url": null,
  "one_liner": "休みだった",
  "lat": 35.1,
  "lng": 139.1,
  "occurred_at": null
}
```

### Response

作成されたPinオブジェクトを返します。

# 3. ピンを編集する

## PATCH /api/pins/{pin_id}

何をするAPI？

既存のPinの情報を編集します。

主に

・one_liner（ひとことメモ）

の更新に使用されます。

Request例

```json
{
  "one_liner": "混んでいたけど雰囲気がよかった"
}
```

Response

更新されたPinオブジェクトを返します。

# 4. ピンの順番を変更する

## POST /api/piss/{trip_id}/{pin_id}/move

何をするAPI？

Pinの表示順を変更します。

Triplogueでは
隣のPinとorder_indexを入れ替える方式
で並び替えを行います。

```json
Request
{
  "direction": "left"
}
```

または

```json
{
  "direction": "right"
}
```

direction の意味

left
→ 1つ前に移動

right
→ 1つ後ろに移動

並び替えのルール

Tripで 一度でも並び替えが行われた場合

すべてのPinに

order_index

が付与されます。

その後新しく作成されたPinは

order_index = 最大値 + 1

として末尾に追加されます。

# 5. ピンを削除する

## DELETE /api/pins/{pin_id}

### 何をするAPI？

指定したPinを削除します。

ユーザーが誤って作成したPinや  
不要になったPinを削除するために使用します。

---

### 認証

必須

ヘッダー

```
Authorization: Bearer <access_token>
```

ownerチェック：必須

---

### Response例

```json
{
  "ok": true
}
```

# フィールド説明

id

PinのID

trip_id

所属するTripのID

photo_url

写真のURL

one_liner

一言メモ

occurred_at

出来事の時刻（EXIFなど）

lat

緯度

lng

経度

order_index

手動並び替え用インデックス

day_index

旅の何日目か

time_bucket

時間帯

例

morning
afternoon
evening

created_at

作成日時

updated_at

更新日時
