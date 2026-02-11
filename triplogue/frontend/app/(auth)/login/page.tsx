//---- 最低限必要なもの ----//
// state: email, password
// state: isLoading, error
// onSubmit で supabase.auth.signInWithPassword({ email, password })
// 成功時 router.replace("/")（暫定でOK）
"use client";

import { useState } from "react"; // 入力中の email / password を一時的に持つため
import { supabase } from "@/lib/supabase/client"; // Supabase Auth にログイン要求を送るため
import { useRouter } from "next/navigation"; // ログイン成功後に画面遷移するため
import Link from "next/link";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  //--- ログイン処理 ---//
  const handleLogin = async () => {
    setError(null); // エラー初期化

    // Supabase にログイン依頼
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    // エラーがあれば表示して終了
    if (error) {
      setError(error.message);
      return;
    }

    // 成功したら次の画面へ
    router.push("/");
  };

  return (
    <main>
      <h1>ログイン</h1>
      {/* ユーザーが文字を打ったら、その文字列を email state に保存する */}
      <input
        type="email"
        placeholder="メールアドレス"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder="パスワード"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button onClick={handleLogin}>ログイン</button>
      {/* ログイン失敗時だけ、メッセージが出る */}
      {error && <p>{error}</p>}
      <p>
        はじめてですか？ <Link href="/auth/signup">新規登録へ</Link>
      </p>
    </main>
  );
}
