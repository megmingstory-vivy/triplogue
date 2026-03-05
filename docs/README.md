# Triplogue Documentation

<br>

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-green)
![Stripe](https://img.shields.io/badge/Stripe-Payments-purple)
![OpenAI](https://img.shields.io/badge/OpenAI-API-blue)
[![CI](https://img.shields.io/github/actions/workflow/status/ms-engineer-bc25-12/TeamB_Triplogue/ci.yml?branch=main)](https://github.com/ms-engineer-bc25-12/TeamB_Triplogue/actions/workflows/ci.yml)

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

## ADR

設計判断の記録

- [ADR 0001: Architecture Decisions](./adr/0001-architecture-decisions.md)

<br>

## Development

開発ルール

- [GitHub Workflow](./development/github-workflow.md)
  GitHub運用ルール

<br>

## Glossary

用語定義

- [Glossary](./glossary.md)

<br>

## システム概要

Triplogueは以下の構成で動作します。

```mermaid
flowchart LR

User --> UI[Next.js App]

UI --> API[Next.js API Routes]

API --> Auth[Supabase Auth]
API --> DB[(Supabase PostgreSQL)]
API --> Storage[(Supabase Storage)]

API --> OpenAI[OpenAI API]

API --> Stripe[Stripe API]
Stripe --> DB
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

<br>

## Documentation Index

Triplogue の設計ドキュメント一覧

### Product

- [Concept](./product/concept.md)  
  Triplogueのコンセプト・設計思想

- [User Flow](./product/user-flow.md)  
  ユーザー体験の流れ

### Architecture

- [System Architecture](./architecture/system-architecture.md)  
  システム構成

- [API Specification](./architecture/api-spec.md)  
  API設計

- [Database Schema](./architecture/db-schema.md)  
  DB設計

- [Subscription Control](./architecture/subscription-control.md)  
  課金・サブスク制御仕様

### ADR

- [ADR 0001: Architecture Decisions](./adr/0001-architecture-decisions.md)

### Development

- [GitHub Workflow](./development/github-workflow.md)  
  GitHub運用ルール

### Glossary

- [Glossary](./glossary.md)  
  用語定義
