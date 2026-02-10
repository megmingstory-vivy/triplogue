# TeamB_Triplogue

<br>

## 起動手順

本プロジェクトは フロントエンド（Node.js） と
バックエンド（Docker / API） で構成されています。

### 必要なもの

- Node.js（推奨: v18 以上）
- npm
- Docker / Docker Compose

<br>

## フロントエンド起動手順

1. ディレクトリ移動

```bash
cd frontend
```

2. 依存関係のインストール（初回のみ）

```bash
npm install
```

3. 環境変数の設定

frontend/.env.local を作成します。

```bash
touch .env.local
```

中身↓

```bash
NEXT_PUBLIC_SUPABASE_URL = Project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY = Publishable key
```

<br>

## API の接続先

NEXT_PUBLIC_API_BASE_URL=http://localhost:8000

1. 起動

```bash
npm run dev
```

2. 動作確認
   ブラウザで以下にアクセスしてください。<br>
   http://localhost:3000/

<br>

## バックエンド起動手順

1. ディレクトリ移動

```bash
cd backend
```

2. Docker 起動（初回はビルドあり）

```bash
docker compose up --build
```

3. 動作確認

- API ドキュメント（Swagger）<br>
  http://localhost:8000/docs

- ヘルスチェック<br>
  http://localhost:8000/health

<br>

4. 環境変数の設定

backend/.env を作成します。

```bash
touch .env
```

中身↓

```bash
SUPABASE_URL = Project URL
SUPABASE_SERVICE_ROLE_KEY = Secret keys
```

### 注意事項

- フロントエンドは バックエンドが起動していないと API 通信に失敗します<br>
  → 先にバックエンドを起動することを推奨します

- Docker が起動していない場合、バックエンドは立ち上がりません

- ポート競合がある場合は以下を確認してください
  - フロントエンド: 3000

  - バックエンド: 8000

### 停止方法

フロントエンド / バックエンド共通

```bash
Ctrl + C
```

Docker コンテナを完全に停止したい場合：

```bash
docker compose down
```

<br>

### Supabase からキーを取得する手順

1. Supabase にログインして、対象プロジェクトを開く。
   https://supabase.com/dashboard/project/orhizmeassjmekdochze

2. Project URL をコピーする

- Project Settings → Date API
- Project URL をコピー

3. API Keys 画面を開く

- Project Settings → API Keys
- Publishable key をコピー
- Secret keys をコピー

## DB

- DB変更は supabase/migrations にSQLを追加する
- Studioは閲覧専用
- GUIで変更しない
