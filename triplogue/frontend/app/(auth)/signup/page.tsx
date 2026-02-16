//--- frontend/app/auth/signup/page.tsx ---//
// Supabaseの signUp を呼び、
// メール確認の有無に応じて「即ログイン」か「確認メール案内」を切り替える
// Next.jsの新規登録ページ

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { getSupabaseClient } from "@/lib/supabase/client";
import { UserPlus } from "lucide-react";

export default function SignupPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [isLoading, setIsLoading] = useState(false); // loading：登録中かどうか（ボタン無効化・文言切り替え）
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null); // message：成功後の案内文（確認メールなど）

  const canSubmit =
    email.trim().length > 0 && password.length > 0 && !isLoading;

  // ボタンを押したときに呼ばれる 非同期処理
  const handleSignup = async () => {
    if (!canSubmit) return;

    setError(null);
    setMessage(null);
    setIsLoading(true);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setError("環境変数（Supabase URL/KEY）が設定されていません。");
        return;
      }

      // Supabase に登録を依頼「この email と password でユーザーを作ってください」
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });

      if (error) {
        setError(error.message);
        return;
      }

      // メール確認OFF: sessionが入り、そのままログイン状態
      if (data.session) {
        router.replace("/");
        router.refresh();
        return;
      }

      // メール確認ON: sessionがnull → 確認案内
      setMessage(
        "確認メールを送信しました。メール内のリンクを開いて登録を完了してください。",
      );
    } catch (e) {
      setError("登録に失敗しました。時間をおいて再度お試しください。");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-dvh bg-zinc-50 px-4">
      {/* ログインと同じ“見え方”にするなら、ここも同じ方針に */}
      <div className="mx-auto flex min-h-dvh w-full max-w-md items-start pt-20">
        <div className="w-full">
          {/* タイトル */}
          <div className="mb-6">
            <div className="text-sm font-semibold text-zinc-900">Triplogue</div>
            <h1 className="mt-2 text-xl font-semibold text-zinc-900">
              新規登録
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              はじめる準備を整えます。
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

            {/* メッセージ */}
            {message && (
              <div className="mb-4 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
                {message}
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
                  autoComplete="new-password"
                  placeholder="8文字以上推奨"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSignup();
                  }}
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-zinc-300 focus:ring-4 focus:ring-zinc-100"
                />
                <p className="mt-2 text-xs text-zinc-500">
                  登録後、メール確認が必要な場合があります。
                </p>
              </div>

              {/* 登録中は押せない・未入力でも押せないボタン */}
              <button
                type="button"
                onClick={handleSignup}
                disabled={!canSubmit}
                className={[
                  "mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium",
                  "transition",
                  canSubmit
                    ? "bg-zinc-900 text-white hover:bg-zinc-800"
                    : "cursor-not-allowed bg-zinc-200 text-zinc-500",
                ].join(" ")}
              >
                <UserPlus size={18} />
                {isLoading ? "登録中…" : "登録する"}
              </button>

              <div className="pt-2 text-center text-sm text-zinc-600">
                すでにアカウントがありますか？{" "}
                <Link
                  href="/login"
                  className="font-medium text-zinc-900 hover:opacity-70"
                >
                  ログインへ
                </Link>
              </div>
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-zinc-500">
            続行することで、サービスの利用に同意したものとみなします。
          </p>
        </div>
      </div>
    </main>
  );
}
