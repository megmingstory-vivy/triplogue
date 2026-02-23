"use client";

import Button from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();

  const redirectTo = params.get("redirectTo") ?? "/trips";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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

    // 元のURLへ戻る
    router.replace(redirectTo);
    router.refresh(); // 任意：ログイン状態を即反映したいなら
  };

  return (
    <main className="mx-auto w-full max-w-sm px-6 py-12">
      <h1 className="text-lg font-medium text-zinc-900">ログイン</h1>

      <div className="mt-6 space-y-3">
        <input
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm outline-none focus:border-zinc-300"
          type="email"
          placeholder="メールアドレス"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <input
          className="w-full rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm outline-none focus:border-zinc-300"
          type="password"
          placeholder="パスワード"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleLogin();
          }}
        />

        <Button
          type="button"
          variant="primary"
          onClick={handleLogin}
          disabled={submitting || !email || !password}
          className="w-full mt-2"
        >
          {submitting ? "ログイン中..." : "ログイン"}
        </Button>

        {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
      </div>

      <p className="mt-8 text-sm text-zinc-600">
        はじめてですか？{" "}
        <Link href="/signup" className="underline text-zinc-900">
          新規登録へ
        </Link>
      </p>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main style={{ padding: 24 }}>Loading...</main>}>
      <LoginInner />
    </Suspense>
  );
}
