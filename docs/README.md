# Triplogue Documentation

Triplogue は、旅の写真・位置情報・メモをもとに
**旅を文章として再構成する Web アプリケーション**です。

このディレクトリでは、Triplogue の設計・仕様をまとめています。

<br>

## ドキュメント構成

### Product

---

プロダクト設計

- [Concept](./product/concept.md)
  Triplogueのコンセプト・設計思想

- [User Flow](./product/user-flow.md)
  ユーザー体験の流れ

<br>

### Architecture

---

システム設計

- [System Architecture](./architecture/system-architecture.md)
  システム構成

- [API Specification](./architecture/api-spec.md)
  API設計

- [Database Schema](./architecture/db-schema.md)
  DB設計

- [Subscription Control](./architecture/subscription-control.md)
  課金・サブスク制御仕様

<br>

### Development

---

開発ルール

- [GitHub Workflow](./development/github-workflow.md)
  GitHub運用ルール

<br>

## システム概要

Triplogueは以下の構成で動作します。

```
User
↓
Next.js (Frontend)
↓
API Routes
↓
Supabase / OpenAI / Stripe
```

主要サービス

- **Next.js**
  UI + API Routes

- **Supabase**
  - Auth
  - PostgreSQL
  - Storage

- **OpenAI**
  - 旅文章生成

- **Stripe**
  - サブスクリプション管理

<br>

## 設計の中心

Triplogueでは **体験の単位を Pin として扱います。**

```

Trip
 └ Pin (experience)
    └ Photos

```

- Trip → 旅
- Pin → 体験
- Photo → 素材

生成文章は **Trip単位で生成**されます。

<br>

## ドキュメントの読み方

初めて読む場合は以下の順番がおすすめです。

1. Concept
2. User Flow
3. System Architecture
4. API Spec
5. DB Schema

この順番で読むと、
Triplogueの設計思想 → 実装仕様まで理解できます。
