# Triplogue APIドキュメント

このフォルダでは、TriplogueのバックエンドAPI仕様を説明します。

Triplogueでは、フロントエンド（Next.js）から  
バックエンド（FastAPI）へAPIリクエストを送り、  
データの取得・保存・更新などを行います。

このドキュメントでは

・どのAPIが存在するのか  
・そのAPIは何をするのか  
・どんなデータを送るのか  
・どんなデータが返ってくるのか

をまとめています。

---

# TriplogueのAPIの役割

Triplogueでは主に次の処理をAPIで行います。

- 旅（Trip）の作成・取得
- ピン（Pin）の作成・編集
- 写真の取り込み
- 旅の文章生成（LLM）
- サブスクリプション状態の確認

フロントエンドはこれらのAPIを呼び出してアプリを動かします。

---

# ドキュメントの読み方

APIは機能ごとにファイルを分けています。

まず **共通ルール（認証など）** を確認し、  
その後に各API仕様を見ると理解しやすくなります。

---

# ドキュメント一覧

## 共通ルール

API全体で共通のルールを説明しています。

- 認証（JWT）
- ピンの並び順
- 読む/生成のロック判定

➡  
[00_conventions.md](./00_conventions.md)

---

## Trips API

旅そのものに関するAPIです。

- 旅一覧取得
- 新しい旅の開始
- 旅の終了
- 進行中の旅取得

➡  
[02_trips.md](./02_trips.md)

---

## Pins API

旅の中の「出来事（Pin）」に関するAPIです。

- ピン一覧取得
- ピン作成
- ピン編集
- ピン並び替え

➡  
03_pins.md

---

## Photos Import API

写真をまとめて取り込み、Pinを自動生成するAPIです。

➡  
04_photos.md

---

## Reading / Generate API

旅の記録から文章を生成するAPIです。

➡  
05_reading_generate.md

---

## 派生フィールド

Tripカードの表示に必要な計算フィールドを説明しています。

例

- has_generated_text
- has_updates_since_generated
- cta
- badge

➡  
90_derived_fields.md

---

## ステータスコード

APIで使用するHTTPステータスコードのルールです。

➡
99_status_codes.md
