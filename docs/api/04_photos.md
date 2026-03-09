# Photos Import API仕様

このAPIは、写真をまとめて取り込み  
**写真からPinを自動生成する**ためのものです。

Triplogueでは

**1枚の写真 → 1つのPin**

として扱います。

写真のEXIF情報がある場合は

・撮影日時  
・位置情報

をPinに自動で設定します。

EXIFが無い場合でも  
Pinは作成されます。

---

# 写真をまとめて取り込む

## POST /api/trips/{trip_id}/photos/import

### 何をするAPI？

複数の写真をまとめて取り込み、  
Pinを自動生成します。

このAPIは主に

・写真の一括インポート  
・スマホの写真アルバムからの取り込み

などで使用されます。

---

### 重要な仕様

このAPIでは

**文章生成（LLM）は行いません。**

写真を追加しただけでは  
`generated_text` は更新されません。

文章生成は別API

POST /generate
POST /regenerate

で行います。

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

### Request例

```json
{
  "photos": [
    {
      "photo_url": "https://example.com/photo1.jpg",
      "exif": {
        "datetime_original": "2025-10-12T10:30:00Z",
        "gps": {
          "lat": 35.0,
          "lng": 139.0
        }
      }
    },
    {
      "photo_url": "https://example.com/photo2.jpg",
      "exif": null
    }
  ]
}
```

### サーバの処理

写真ごとに次の処理を行います。

① Pinを作成

② EXIFがある場合

occurred_at
lat
lng

を自動設定

③ EXIFが無い場合

これらの値は

NULL

のまま保存されます。

Response例

```json
{
  "created": 42
}
```

### Pin生成ルール

写真インポートで生成されるPinは

次のルールで作られます。

EXIFあり
occurred_at = 撮影日時
lat = GPS緯度
lng = GPS経度
EXIFなし
occurred_at = NULL
lat = NULL
lng = NULL
並び順

Pinの並び順は

00_conventions.md

で定義されている
Pinソート規則に従います。

このAPIの目的

写真をアップロードするだけで
旅の記録を簡単に作れるようにすることです。

ユーザーは

・写真だけアップロードする
・あとからひとことを追加する

という使い方ができます。
