"use client";

import Button from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();

  const redirectTo = params.get("redirectTo") ?? "/trips";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting] = useState(false);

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
    <main className="min-h-dvh px-6">
      <div className="mx-auto flex min-h-dvh w-full max-w-sm items-start pt-16">
        <div className="w-full">
          {/* タイトル */}
          <div className="mb-6">
            {/* welcome と同じロゴ感（Jenson） */}
            <div className="text-[#4A443B] font-jenson font-light text-[20px] tracking-[0.03em]">
              Triplogue
            </div>

            <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.01em] text-[#2F3438]">
              ログイン
            </h1>

            <p className="mt-1 text-sm text-[#5B5852]">
              旅の記録に戻りましょう。
            </p>
          </div>

          {/* カード */}
          <div className="rounded-3xl border border-white/35 bg-white/78 backdrop-blur-md px-5 py-6 shadow-[0_16px_50px_rgba(0,0,0,0.10)]">
            {/* エラー */}
            {error && (
              <div className="mb-4 rounded-2xl border border-red-200/70 bg-red-50/70 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#5B5852]">
                  メールアドレス
                </label>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="trip@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={[
                    "w-full rounded-xl border border-black/10 bg-white/85 px-3 py-2 text-sm text-[#2F3438]",
                    "outline-none transition",
                    "focus:border-black/15 focus:ring-4 focus:ring-black/5",
                  ].join(" ")}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[#5B5852]">
                  パスワード
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleLogin();
                  }}
                  className={[
                    "w-full rounded-xl border border-black/10 bg-white/85 px-3 py-2 text-sm text-[#2F3438]",
                    "outline-none transition",
                    "focus:border-black/15 focus:ring-4 focus:ring-black/5",
                  ].join(" ")}
                />
              </div>
            </div>

            <div className="mt-10">
              <Button
                type="button"
                variant="primary"
                onClick={handleLogin}
                disabled={submitting || !email || !password}
                className="w-full gap-2"
              >
                {submitting ? "ログイン中…" : "ログイン"}
              </Button>
            </div>

            <div className="pt-4 text-center text-sm text-[#5B5852]">
              はじめてですか？{" "}
              <Link
                href="/signup"
                className="font-medium text-[#2F3438] hover:opacity-70"
              >
                新規登録へ
              </Link>
            </div>
          </div>

          {/* フッター */}
          <p className="mt-4 text-center text-xs text-[#5B5852]/80">
            続行することで、サービスの利用に同意したものとみなします。
          </p>
        </div>
      </div>
    </main>
  );
}
export default function Page() {
  return <LoginInner />;
}
