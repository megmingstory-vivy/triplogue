"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { getSupabaseClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();

  const redirectTo = params.get("redirectTo") ?? "/trips";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async () => {
    setError(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError("Supabase設定が読み込めません。");
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setError(error.message);
      return;
    }

    // ✅ ここが重要：元のURLへ戻る
    router.replace(redirectTo);
  };

  return (
    <main style={{ padding: 24 }}>
      <h1>ログイン</h1>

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

      {error && <p>{error}</p>}

      <p>
        はじめてですか？ <Link href="/signup">新規登録へ</Link>
      </p>
    </main>
  );
}

