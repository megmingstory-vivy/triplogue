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

import Link from "next/link";
import { useRouter } from "next/navigation"; // ログイン成功後にページ遷移するため
import { useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client"; // Supabaseに接続するための関数
import { LogIn } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();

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
      router.replace("/");
      // Server Componentを再取得(確実にログイン状態がUIに反映されるように)
      router.refresh();
      // 例外処理
    } catch (e) {
      setError("ログインに失敗しました。時間をおいて再度お試しください。");
      // ローディング解除
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-dvh bg-zinc-50 px-4">
      <div className="mx-auto flex min-h-dvh w-full max-w-md items-start pt-20">
        <div className="w-full">
          {/* タイトル */}
          <div className="mb-6">
            <div className="text-sm font-semibold text-zinc-900">Triplogue</div>
            <h1 className="mt-2 text-xl font-semibold text-zinc-900">
              ログイン
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              旅の記録に戻りましょう。
            </p>
          </div>

          {/* カード */}
          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            {/* エラー */}
            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-3">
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

              <button
                type="button"
                onClick={handleLogin}
                disabled={!canSubmit}
                className={[
                  "mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium",
                  "transition",
                  canSubmit
                    ? "bg-zinc-900 text-white hover:bg-zinc-800"
                    : "cursor-not-allowed bg-zinc-200 text-zinc-500",
                ].join(" ")}
              >
                <LogIn size={18} />
                {isLoading ? "ログイン中…" : "ログイン"}
              </button>

              <div className="pt-2 text-center text-sm text-zinc-600">
                はじめてですか？{" "}
                <Link
                  href="/signup"
                  className="font-medium text-zinc-900 hover:opacity-70"
                >
                  新規登録へ
                </Link>
              </div>
            </div>
          </div>

          {/* フッター（控えめ） */}
          <p className="mt-4 text-center text-xs text-zinc-500">
            続行することで、サービスの利用に同意したものとみなします。
          </p>
        </div>
      </div>
    </main>
  );
}
