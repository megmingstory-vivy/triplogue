# Trips API仕様

---

## GET /api/trips/{id}/read

認証：必須  
ownerチェック：必須  
課金判定：なし

返却：

- trip_id
- status
- title
- text
- generated_at
- has_updates_since_generated

---

## POST /api/trips/{id}/generate

認証：必須  
ownerチェック：必須

課金判定：

- 無料枠 または サブスク有効

エラー：

- 402 Payment Required
- 409 statusがarchivedでない場合

---

## POST /api/trips/{id}/regenerate

認証：必須  
ownerチェック：必須  
サブスク必須

エラー：

- 402 Payment Required
- 409 statusがarchivedでない場合
