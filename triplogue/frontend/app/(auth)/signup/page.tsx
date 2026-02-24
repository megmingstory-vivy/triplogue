//--- frontend/app/auth/signup/page.tsx ---//
// Supabaseの signUp を呼び、
// メール確認の有無に応じて「即ログイン」か「確認メール案内」を切り替える
// Next.jsの新規登録ページ

"use client";

import Button from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/supabase/client";
import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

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
    } catch {
      setError("登録に失敗しました。時間をおいて再度お試しください。");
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
            {/* Welcomeと同じロゴ */}
            <div className="text-[#4A443B] font-jenson font-light text-[20px] tracking-[0.03em]">
              Triplogue
            </div>

            <h1 className="mt-1 text-[22px] font-semibold tracking-[-0.01em] text-[#2F3438]">
              新規登録
            </h1>

            <p className="mt-1 text-sm text-[#5B5852]">
              はじめる準備を整えます。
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

            {/* メッセージ */}
            {message && (
              <div className="mb-4 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-700">
                {message}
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
            </div>

            {/* ボタン */}
            <div className="mt-6">
              <Button
                type="button"
                variant="primary"
                onClick={handleSignup}
                disabled={!canSubmit}
                className="w-full gap-2"
              >
                <UserPlus size={18} />
                {isLoading ? "登録中…" : "登録する"}
              </Button>
            </div>

            <div className="pt-4 text-center text-sm text-zinc-600">
              すでにアカウントがありますか？{" "}
              <Link
                href="/login"
                className="font-medium text-zinc-900 hover:opacity-70"
              >
                ログインへ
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
