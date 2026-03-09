# Subscription API仕様

このAPIは、Triplogueのサブスクリプション決済に関する処理を行います。

決済には Stripe を使用しています。

---

# 1. サブスクリプション状態を取得

## GET /api/subscription/status

### 何をするAPI？

現在のユーザーのサブスクリプション状態を取得します。

このAPIは主に

・課金ロック判定  
・UIの表示制御

に使用されます。

---

### Response例

```json
{
  "subscription_is_active": true
}
```

# 2. Checkoutセッション作成

## POST /api/subscription/checkout

何をするAPI？

Stripe Checkout のセッションを作成します。

このAPIは

「プランを見る」
「サブスク登録」

ボタンを押したときに呼ばれます。

処理の流れ

Stripe Checkout セッション作成

checkout_url を返す

フロントがStripeページへリダイレクト

Response例

```json
{
  "checkout_url": "https://checkout.stripe.com/..."
}
```

# 3. Stripe Webhookを受け取る

## POST /api/stripe/webhook

### 何をするAPI？

Stripeから送られるWebhook通知を受け取るためのAPIです。

このAPIはフロントエンドから呼ぶものではなく、  
Stripeが決済結果をサーバへ通知するときに使用されます。

---

### 主な用途

- 決済成功の反映
- subscription status の更新
- current_period_end の更新

---

### 注意

このAPIは Stripe の署名検証を行う必要があります。

そのため、通常のJSON APIとは少し性質が異なります。
