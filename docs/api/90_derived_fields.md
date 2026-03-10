# 派生フィールド（Derived Fields）

Trip一覧APIでは、データベースの値だけでなく  
**UI表示のための計算フィールド**を返しています。

これらを **派生フィールド（Derived Fields）** と呼びます。

サーバ側で計算して返すことで

・フロントのロジックを簡単にする  
・UIの状態を統一する

という目的があります。

---

# 1. has_generated_text

このTripに **生成された文章が存在するか** を表します。

### 計算方法

has_generated_text = generated_text != null

---

### true

文章が生成されている

---

### false

まだ生成されていない

---

# 2. has_updates_since_generated

文章生成のあとに  
**Pinが追加または更新されたか** を表します。

この値は

「更新する」ボタンを表示するか

を判断するために使います。

---

### 計算方法

まず

generated_at IS NULL

の場合

false

になります。

（まだ生成していないため）

---

それ以外の場合

次の条件を確認します。

exists pin.updated_at > generated_at

もし存在する場合

true

---

### true

文章生成のあとに素材が増えている  
→ 「更新する」ボタン

---

### false

生成後に変更なし  
→ 「読む」ボタン

---

# 3. cta（カードのボタン）

Tripカードに表示するボタンです。

状態によって変化します。

---

### active

記録する

---

### archived + has_generated_text = false

まとめる

---

### archived + has_generated_text = true + 更新あり

更新する

---

### archived + has_generated_text = true + 更新なし

読む

---

# 4. badge（カードのラベル）

Tripカードに表示する補助ラベルです。

例

進行中
更新あり

---

# 5. is_locked

そのTripが **課金ロックされているか** を表します。

### true

サブスク未加入かつ  
無料枠を使い切っている

---

### false

以下のどちらか

trip.is_free_readable = true

または

subscription_is_active = true

---

# 6. thumbnail_url

Tripカードに表示するサムネイル画像です。

MVPでは

**ソート後の最初のPinのphoto_url**

を使用します。

---

### 例

Pin一覧

Pin1 photo
Pin2 photo
Pin3 photo

この場合

Pin1.photo_url

がサムネイルになります。

---

### 将来拡張

将来的には

generated_pin_ids

などを保存し

生成文章に使われた写真を  
サムネイルとして表示する設計も可能です。
