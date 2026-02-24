// frontend/app/(auth)/login/page.tsx

//--- 流れ ---//
// 入力
// ↓
// 送信ボタン押す
// ↓
// ローディングON
// ↓
// Supabaseにログイン依頼
// ↓
// 成功 → ホームへ
// 失敗 → エラー表示
// ↓
// ローディングOFF

"use client";

import Button from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/supabase/client"; // Supabaseに接続するための関数
import { LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation"; // ログイン成功後にページ遷移するため
import { useState } from "react";

export default function LoginPage() {
  const router = useRouter();
  const params = useSearchParams();
  const redirectTo = params.get("redirectTo") ?? "/"; // 既定は /

  // 内部パスだけ許可するガード
  const safeRedirectTo =
    redirectTo.startsWith("/") && !redirectTo.startsWith("//")
      ? redirectTo
      : "/";

  // 入力フォームの中身
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // ログイン中かどうか
  const [isLoading, setIsLoading] = useState(false);
  // エラーメッセージ表示用
  const [error, setError] = useState<string | null>(null);

  // 送信可能か判定
  // 入力が空でない かつ ログイン処理中でない ときだけ送信可能。
  const canSubmit =
    email.trim().length > 0 && password.length > 0 && !isLoading;

  //----- ログイン処理 -----//
  const handleLogin = async () => {
    // 送信可能かチェック
    if (!canSubmit) return;

    // 古いエラーを消す,ローディング状態にする
    setError(null);
    setIsLoading(true);

    // Supabase接続取得
    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("環境変数（Supabase URL/KEY）が設定されていません。");
        return;
      }

      // Supabaseに「このメールとパスワードでログインさせて」と送っている。
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setError(error.message);
        return;
      }

      // ログイン後に戻るボタンで戻らせない設計
      router.replace(safeRedirectTo);
      // Server Componentを再取得(確実にログイン状態がUIに反映されるように)
      router.refresh();
      // 例外処理
    } catch {
      setError("ログインに失敗しました。時間をおいて再度お試しください。");
      // ローディング解除
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-dvh px-6">
      <div className="mx-auto flex min-h-dvh w-full max-w-sm items-start pt-16">
        <div className="w-full">
          {/* タイトル */}
          <div className="mb-6">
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
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
                  メールアドレス
                </label>
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="trip@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-300 focus:ring-4 focus:ring-zinc-100"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600">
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
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-300 focus:ring-4 focus:ring-zinc-100"
                />
              </div>
            </div>
            <div className="mt-12">
              <Button
                type="button"
                variant="primary"
                onClick={handleLogin}
                disabled={!canSubmit}
                className="w-full gap-2"
              >
                <LogIn size={18} />
                {isLoading ? "ログイン中…" : "ログイン"}
              </Button>
            </div>

            <div className="pt-4 text-center text-sm text-zinc-600">
              はじめてですか？{" "}
              <Link
                href="/signup"
                className="font-medium text-zinc-900 hover:opacity-70"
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
