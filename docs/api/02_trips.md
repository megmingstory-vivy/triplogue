# Trips API仕様

Tripは「1つの旅」を表します。

ユーザーは

・旅を開始する  
・旅を終了する  
・旅の一覧を見る

といった操作を行います。

このファイルでは「旅そのもの」に関するAPIを説明します。

---

# 1. Trip一覧を取得する

## GET /api/trips

### 何をするAPI？

ユーザーが今まで作った「旅の一覧」を取得します。

このデータは主に **トップページの旅カード一覧**を表示するために使います。

例えばフロントではこのような画面になります。

・鎌倉の旅  
・北海道の旅  
・沖縄の旅

それぞれのカードに

・タイトル  
・状態（進行中 / 読める / 更新あり）  
・サムネイル

を表示します。

---

### 認証

必須  
ログインしていないと取得できません。

ヘッダー

```
Authorization: Bearer <access_token>
```

ownerチェック：必須  
課金判定：なし

### Response例

```json
{
  "trips": [
    {
      "id": "uuid",
      "status": "archived",
      "title": "2025年10月の鎌倉の旅",
      "started_at": "2025-10-12",
      "ended_at": "2025-10-13",
      "generated_at": "2025-10-20T10:00:00Z",
      "has_generated_text": true,
      "has_updates_since_generated": true,
      "badge": "更新あり",
      "cta": "更新する",
      "is_locked": false,
      "thumbnail_url": "https://..."
    }
  ]
}
```

---

# 2. 新しい旅を開始する

## POST /api/trips

### 何をするAPI？

新しい旅を開始します。

ただし Triplogue では  
**同時に1つの旅しか進行できない仕様です。**

そのため、

すでに `active` 状態の旅が存在する場合は  
新しいTripを作らず **そのTripをそのまま返します。**

### Request

```json
{}
```

### Response

```json
{
  "trip": {
    "id": "uuid",
    "status": "active",
    "title": "旅 #3"
  }
}
```

# 3. 旅の詳細を取得

## GET /api/trips/{trip_id}

### 何をするAPI？

旅の詳細情報を取得します。

このAPIは主に  
**記録モード（地図 + ピン一覧画面）**  
を開くときに使用します。

フロントエンドでは、このAPIで取得したTrip情報をもとに

・地図の表示  
・ピン一覧の取得  
・生成状態の確認

などを行います。

### 認証

必須

ログインしていない場合はアクセスできません。

ヘッダー

```
Authorization: Bearer <access_token>
```

ownerチェック：必須  
課金判定：なし

### Response例

```json
{
  "trip": {
    "id": "uuid",
    "status": "active",
    "title": "2025年10月の旅",
    "generated_at": null,
    "has_generated_text": false,
    "has_updates_since_generated": false
  }
}
```

# 4. 旅を終了する

## POST /api/trips/{trip_id}/archive

### 何をするAPI？

旅を終了します。

内部的には
status = archived
に変更されます。

旅が終了すると
「まとめる」ボタンが表示され
文章生成ができるようになります。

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

### Request

特にリクエストボディはありません。

---

### Response例

```json
{
  "trip": {
    "id": "uuid",
    "status": "archived"
  }
}
```

# 5. 進行中の旅を取得

## GET /api/trips/active

### 何をするAPI？

現在進行中の旅（status = active）を取得します。

Triplogueでは  
**同時に1つの旅しか進行できない仕様**のため、

このAPIは

・アプリ起動時  
・ホーム画面表示時

などに呼び出され、

「進行中の旅があるか」を確認するために使われます。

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

### Response（進行中の旅がある場合）

```json
{
  "trip": {
    "id": "uuid",
    "status": "active",
    "title": "2025年10月の旅"
  }
}
```

### Response（進行中の旅がない場合）

以下のいずれかを返します。

null

または

204 No Content

# フィールド説明

id
旅のID

status

旅の状態

active
→ 旅の途中

archived
→ 旅が終了している

title
旅のタイトル

generated_at
文章生成が実行された日時

has_generated_text

この旅に文章があるか

true
→ 文章あり

false
→ まだ生成していない

has_updates_since_generated

文章生成のあとに素材が増えたか

true
→ 更新するボタン

false
→ 読むボタン

badge

UIで表示するラベル

cta

カードに表示するボタン

例

読む
まとめる
更新する

thumbnail_url

カードに表示するサムネイル画像
