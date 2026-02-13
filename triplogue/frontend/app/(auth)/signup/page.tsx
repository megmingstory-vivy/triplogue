//--- frontend/app/auth/signup/page.tsx ---//
// Supabaseの signUp を呼び、
// メール確認の有無に応じて「即ログイン」か「確認メール案内」を切り替える
// Next.jsの新規登録ページ

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client"; // Supabase認証APIを使う

export default function SignupPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false); // loading：登録中かどうか（ボタン無効化・文言切り替え）

  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null); // message：成功後の案内文（確認メールなど）

  // ボタンを押したときに呼ばれる 非同期処理
  const handleSignup = async () => {
    // 前回のエラー・メッセージを消す
    setError(null);
    setMessage(null);
    setLoading(true);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("環境変数（Supabase URL/KEY）が設定されていません。");
      return;
    }

    // Supabase に登録を依頼「この email と password でユーザーを作ってください」
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
      });

      // エラーがあったら即終了
      if (error) {
        setError(error.message);
        return;
      }

      // Supabaseの「メール確認」設定次第で挙動が分かれます
      // - 確認OFF: data.session が入り、そのままログイン状態になりやすい
      // - 確認ON : data.session が null になり、確認メールが必要
      if (data.session) {
        router.push("/trips");
        return;
      }

      setMessage(
        "確認メールを送信しました。メール内のリンクを開いて登録を完了してください。",
      );
      // 成功でも失敗でも「登録中…」状態を解除
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={{ maxWidth: 420, margin: "40px auto", padding: 16 }}>
      <h1 style={{ fontSize: 24, marginBottom: 16 }}>新規登録</h1>

      <label style={{ display: "block", marginBottom: 8 }}>
        メールアドレス
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          style={{ width: "100%", padding: 8, marginTop: 4 }}
        />
      </label>

      <label style={{ display: "block", marginBottom: 12 }}>
        パスワード
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="8文字以上推奨"
          style={{ width: "100%", padding: 8, marginTop: 4 }}
        />
      </label>

      {/* 登録中は押せない・未入力でも押せないボタン */}
      <button
        onClick={handleSignup}
        disabled={loading || !email || !password}
        style={{ width: "100%", padding: 10 }}
      >
        {loading ? "登録中..." : "登録する"}
      </button>

      {error && <p style={{ marginTop: 12 }}>{error}</p>}
      {message && <p style={{ marginTop: 12 }}>{message}</p>}

      <p style={{ marginTop: 16 }}>
        すでにアカウントがありますか？ <Link href="/login">ログインへ</Link>
      </p>
    </main>
  );
}
