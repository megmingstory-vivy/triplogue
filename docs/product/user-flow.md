# ユーザーフロー（Triplogue / MVP）

## 概要

Triplogueは「旅を記録するアプリ」ではなく  
**旅をあとから読むためのアプリ**として設計されている。

そのため

- 旅中は記録を強制しない
- 落ち着いたタイミングで整理できる
- 最後に文章として読む

という流れを前提にする。

<br>

## 全体フロー

```mermaid
flowchart TD

A[アプリ起動]
B[旅を開始]
C[写真を取り込む]
D[ピンを整理]
E[旅を終了]
F[文章を生成]
G[旅を読む]

A --> B
B --> C
C --> D
D --> E
E --> F
F --> G
```

<br>

## フロー詳細

### 1. アプリ起動

ユーザーがアプリを開く。

システム:

- `GET /api/me`
- ログイン状態を確認

<br>

### 2. 旅を開始

ユーザーが「旅を始める」を押す。

システム:

```
POST /api/trips
```

挙動:

- active trip があればそれを返す
- なければ新規 trip を作成

<br>

### 3. 写真を取り込む

ユーザーが旅の写真をまとめて取り込む。

```
POST /api/trips/:trip_id/photos/import
```

システム:

- Storage に保存
- EXIF情報取得
- pins を自動生成

<br>

### 4. ピンを整理

ユーザーは体験の順番を調整できる。

```
POST /api/trips/:trip_id/pins/:pin_id/move
```

ルール:

- 隣の pin と `order_index` を swap
- UIは `order_index asc` で表示

<br>

### 5. 旅を終了

ユーザーが「旅を終了」を押す。

```
POST /api/trips/:trip_id/archive
```

挙動:

```
status = archived
```

<br>

### 6. 文章生成（まとめる）

ユーザーが「文章にする」を押す。

```
POST /api/trips/:trip_id/generate
```

制御:

- 無料枠1旅
- またはサブスク

生成:

- OpenAIで文章生成
- trips.generated_text に保存

<br>

### 7. 再生成（更新）

新しい素材を追加した後、文章を更新できる。

```
POST /api/trips/:trip_id/regenerate
```

制御:

- サブスクのみ

<br>

### 8. 旅を読む

ユーザーは生成された文章を読む。

```
GET /api/trips/:trip_id/read
```

特徴:

- 読む操作は常に無料
- 生成済み文章はいつでも読める
