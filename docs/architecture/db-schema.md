# DB設計書

<br>

## 方針

Triplogueでは以下の原則でデータ構造を設計する。

- 旅を中心とした構造
- 体験単位は「Pin」
- 写真はPinに紐づく素材
- 生成文章はTrip単位
- 無料生成枠はTripに刻印する

<br>

## ER図

```mermaid
erDiagram
  trips {
    uuid id PK
    uuid user_id
    text status
    text title
    text generated_text
    timestamptz generated_at
    timestamptz last_material_at
    bool is_free_readable
    timestamptz created_at
    timestamptz updated_at
  }

  pins {
    uuid id PK
    uuid trip_id FK
    text photo_url
    text one_liner
    timestamptz occurred_at
    float8 lat
    float8 lng
    int4 order_index
    timestamptz pin_occurred_at
    int4 day_index
    text time_bucket
    text photo_key_w1200
    text location_name
    timestamptz created_at
    timestamptz updated_at
  }

  photos {
    uuid id PK
    uuid pin_id FK
    text bucket
    text storage_path
    timestamptz created_at
    timestamptz updated_at
  }

  subscriptions {
    uuid id PK
    uuid user_id
    text provider
    text provider_customer_id
    text provider_subscription_id
    text status
    timestamptz current_period_start
    timestamptz current_period_end
    bool cancel_at_period_end
    timestamptz created_at
    timestamptz updated_at
  }

  trips ||--o{ pins : "has many"
  pins  ||--o{ photos : "has many"
```

  <br>

## テーブル一覧

| Table         | 役割             |
| ------------- | ---------------- |
| trips         | 旅のメタ情報     |
| pins          | 体験（地図ピン） |
| photos        | 写真素材         |
| subscriptions | サブスク状態     |

<br>

## trips

旅の基本情報。

| column           | type        | description            |
| ---------------- | ----------- | ---------------------- |
| id               | uuid        | PK                     |
| user_id          | uuid        | 所有ユーザー           |
| status           | text        | active / archived      |
| title            | text        | 旅タイトル             |
| generated_text   | text        | 生成された文章         |
| generated_at     | timestamptz | 最終生成日時           |
| last_material_at | timestamptz | 素材更新日時           |
| is_free_readable | bool        | 無料生成枠を消費した旅 |
| created_at       | timestamptz | 作成日時               |
| updated_at       | timestamptz | 更新日時               |

<br>

### 補足

---

### is_free_readable

無料生成枠の消費フラグ。

```
true  = この旅で無料生成を消費済み

false = 無料生成未使用
```

無料生成判定は以下で行う

```
select count(*)

from trips

where user_id = :user_id

and is_free_readable = true

```

存在すれば無料枠は消費済み。

<br>

## pins

旅の中の体験を表す。

Triplogueでは **体験の単位はPin** とする。

| column          | type        | description |
| --------------- | ----------- | ----------- |
| id              | uuid        | PK          |
| trip_id         | uuid        | trips.id    |
| photo_url       | text        | 代表写真    |
| one_liner       | text        | 一言メモ    |
| occurred_at     | timestamptz | 体験時刻    |
| lat             | float8      | 緯度        |
| lng             | float8      | 経度        |
| order_index     | int         | 並び順      |
| pin_occurred_at | timestamptz | ピン時刻    |
| day_index       | int         | 旅の日数    |
| time_bucket     | text        | 朝/昼/夕/夜 |
| location_name   | text        | 場所名      |
| photo_key_w1200 | text        | サムネイル  |
| created_at      | timestamptz | 作成日時    |
| updated_at      | timestamptz | 更新日時    |

<br>

### 並び順

並び替えは `order_index` を使用。

```

select *

from pins

where trip_id = :trip_id

order by order_index asc

```

<br>

### move API

隣のPinと `order_index` を入れ替える。

<br>

## photos

写真素材。

Storageのオブジェクトを参照する。

| column       | type        | description    |
| ------------ | ----------- | -------------- |
| id           | uuid        | PK             |
| pin_id       | uuid        | pins.id        |
| bucket       | text        | Storage bucket |
| storage_path | text        | Storage path   |
| created_at   | timestamptz | 作成日時       |
| updated_at   | timestamptz | 更新日時       |

<br>

## subscriptions

サブスク状態。

| column                   | type        | description                  |
| ------------------------ | ----------- | ---------------------------- |
| id                       | uuid        | PK                           |
| user_id                  | uuid        | users.id                     |
| provider                 | text        | stripe                       |
| provider_customer_id     | text        | Stripe customer id           |
| provider_subscription_id | text        | Stripe subscription id       |
| status                   | text        | active / trialing / canceled |
| current_period_start     | timestamptz | 開始                         |
| current_period_end       | timestamptz | 終了                         |
| cancel_at_period_end     | bool        | 次回終了                     |
| created_at               | timestamptz | 作成日時                     |
| updated_at               | timestamptz | 更新日時                     |

<br>

## 関係図

```

users
 └ Trip
      └ Pin (experience)
           └ Photos

```

サブスク

```

users
 └ subscriptions

```
