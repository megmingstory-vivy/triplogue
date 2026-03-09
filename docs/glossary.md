# Glossary

Triplogueで使用する主要な用語の定義。

<br>

## Trip

旅の単位。

- 1つの旅を表す
- 生成文章は Trip 単位で保存される
- trips テーブルに対応

<br>

## Pin

旅の中の **体験単位**。

- 地図上のピンとして表現
- 写真・メモ・位置情報を持つ
- pins テーブルに対応

<br>

## Photo

Pinに紐づく写真素材。

- Supabase Storage に保存
- photos テーブルで管理

<br>

## Generate

旅の素材から文章を **初回生成**する処理。

条件

- 無料枠未消費
- または subscription_is_active

<br>

## Regenerate

新しい素材を含めて **文章を再生成**する処理。

条件

- subscription_is_active
