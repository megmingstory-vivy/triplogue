# GitHub運用ルール

<br>

## 基本方針

Triplogueでは以下の原則でGitHub運用を行う。

```

1タスク = 1ブランチ = 1プルリクエスト

```

- タスクごとにブランチを作成する
- タスク完了後にPRを作成する
- PRレビューを通してmainにマージする

<br>

### ブランチ命名

ブランチ名は以下の形式にする。

```
<type>/<task-name>
```

例

```
feature/post-api-trips
fix/pin-order
refactor/api-structure
docs/update-architecture
```

#### type

| type     | 用途         |
| -------- | ------------ |
| feature  | 新機能       |
| fix      | バグ修正     |
| refactor | 内部整理     |
| docs     | ドキュメント |
| style    | UI調整       |
| chore    | その他       |

<br>

## 開発フロー

### 1. ブランチ作成

タスク開始時にブランチを作成する。

```bash
git switch -c feature/post-api-trips
```

※旧書き方

```
git checkout-b feature/post-api-trips
```

<br>

### 2. 開発

タスクを実装する。

<br>

### 3. コード品質チェック（pre-commit）

このプロジェクトでは **pre-commit** を使用して、
コミット時にコード品質チェックを自動実行する。

### 実行タイミング

```
git commit
```

のタイミングで以下が自動実行される。

### 実行内容

```
ruff check
ruff format
```

自動修正される内容

- import順の整理
- 未使用変数の削除
- フォーマット修正

エラーが残っている場合、コミットは失敗する。

---

### 手動実行（必要な場合）

pre-commitを通さず事前に確認したい場合は以下を実行する。

```bash
ruff check . --fix
ruff format .
```

<br>

### 4. コミット

```
git add .
git commit-m"feat: add POST /api/trips"
```

---

### 5. push

タスクが完了したらリモートへpushする。

```
git push origin feature/post-api-trips
```

<br>

### 6. プルリクエスト作成

GitHubでPRを作成する。

PRには以下を記載する。

- 変更概要
- 関連Issue
- 実装内容
- レビュー観点

<br>

### Issue連携

---

### Issueを完了する場合

```
Closes #12
```

PRマージ時にIssueが自動クローズされる。

<br>

### Issueを関連付けるだけ

```
Related to #12
```

Issueは閉じない。

<br>

### 7. レビュー依頼

レビュワーにレビューを依頼する。

<br>

### 8. マージ

レビュー完了後、mainへマージする。

<br>

### 9. mainを更新

作業ブランチ終了後、mainを最新にする。

```
git checkout main
git fetch origin
git merge origin/main
```

<br>

### 10. 次のタスクへ

新しいブランチを作成する。

```
git switch -c feature/next-task
```

<br>

## PRテンプレート

`.github/pull_request_template.md` を使用する。

```
## 1. 概要

<!-- なぜこのPRが必要か / 何をしたか -->

## 2. 種類

- [ ] Feature
- [ ] Bug Fix
- [ ] Refactor
- [ ] Docs / Style
- [ ] Config / Infra

## 3. 関連Issue

Closes #Issue番号
Related to #Issue番号

## 4. 対応内容

変更内容を箇条書きで記載

## 5. レビューポイント

レビュワーに確認してほしい点

## 6. 備考

補足事項
```

<br>

## コミットメッセージルール（推奨）

```
feat: 新機能
fix: バグ修正
refactor: リファクタ
docs: ドキュメント
style: 見た目調整
chore: その他
```

例

```
feat: add photo import api
fix: pin order swap bug
docs: update architecture docs
```
