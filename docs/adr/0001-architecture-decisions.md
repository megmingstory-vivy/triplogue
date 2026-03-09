# ADR 0001: アーキテクチャ設計判断（Triplogue / MVP）

<br>

## Status

Accepted

<br>

## Context（背景）

Triplogueは、旅の写真・位置情報・メモをもとに、旅を「文章」として再構成する。
旅中の操作負荷を増やさず、後から落ち着いてまとめられるUXを重視する。

要件上、以下の統合が必要になる。

- 認証（ログインユーザーの特定）
- DB（旅・ピン・写真・生成結果）
- 画像保存（写真/サムネイル）
- 生成AI（文章生成・再生成）
- 課金（無料枠1旅、以降サブスク）

<br>

## Decision（判断）

### 1. Next.js をフロント＋APIの中心にする

- UIは Next.js（App Router）
- APIは Next.js API Routes（/api/\*）に寄せる

**理由**

- フロントとAPIのI/Fが揃い、変更が追いやすい
- 認証・権限チェックをAPI側で統一しやすい
- MVPの開発速度が高い

---

### 2. Supabase を Auth / DB / Storage の統合基盤にする

- Auth: JWT検証の基盤
- DB: PostgreSQL
- Storage: 写真を保持

**理由**

- 旅の中核データ（trips/pins/photos）を一貫して管理できる
- 画像（Storage）とDB参照の連携が自然
- MVPでの運用負荷が低い

---

### 3. 体験の単位を Pin とする（データ設計の中心）

- trips → pins → photos の階層
- 生成文章は trips 単位で保持

**理由**

- 「写真」ではなく「体験」に寄せることで、読み返し体験が設計しやすい
- 写真の有無に依存せず体験を表現できる（ピン手動追加にも対応）
- 文章生成の入力構造が安定する

---

### 4. 並び替えは order_index + 隣swap方式にする

- move APIで隣のPinと order_index を入れ替える

**理由**

- 重複が起きにくく安全
- 実装が単純でデバッグしやすい
- Trello/Notion系と同じ考え方で安定運用できる

---

### 5. 課金仕様は「無料1旅 + regenerateはサブスクのみ」

- generate: 無料枠未消費 or subscription_is_active
- regenerate: subscription_is_active のみ
- read: 常に許可

**理由**

- MVP要件（無料体験を残しつつ、再生成を価値にする）に合う
- 生成コストを抑えやすい
- 仕様が明確でUIに落とし込みやすい

<br>

## Consequences（影響）

### Positive

- MVP開発が速い（UI/API/認証/DB/Storageを一体で進められる）
- 体験中心（Pin）で設計がブレにくい
- 課金制御がシンプルで実装ミスが起きにくい

### Negative / Risks

- Next.js APIに責務が集まりやすい（将来分割の余地を残す）
- 生成や決済の失敗時のリトライ/例外設計が今後必要
- Storage/DBのアクセス制御（RLS等）は要件に応じて強化が必要

<br>

## Related Documents

- [System Architecture](../architecture/system-architecture.md)  
  システム構成

- [API Specification](../architecture/api-spec.md)  
  API設計

- [Database Schema](../architecture/db-schema.md)  
  DB構造

- [Subscription Control](../architecture/subscription-control.md)  
  課金制御
