# サブスク制御仕様

## 概要

無料で1旅のみ文章生成可能。
再生成はサブスク加入者のみ許可。

生成済み文章の読み返しは常に可能。

---

## データ構造

### trips

- is_free_readable: boolean
  - 無料枠を消費した旅に刻印する
  - 無料枠は固定（繰り上がりなし）

---

## 判定ロジック

### subscription_is_active

- subscriptions.status in ('active','trialing')
- current_period_end > now()

---

## エンドポイント制御

### POST /generate

許可条件：

- trip.is_free_readable = true
- または subscription_is_active = true

それ以外は 402

MVP制約：

- trip.status = archived のみ許可

---

### POST /regenerate

許可条件：

- subscription_is_active = true

未加入は常に 402

MVP制約：

- trip.status = archived のみ許可

---

### GET /read

- 課金判定なし
- generated_text を返す
