"use client";

import Button from "@/components/ui/button";
import { getSupabaseClient } from "@/lib/supabase/client";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
// 2/21追加：サブスク状態取得関数をimport
import { fetchSubscriptionStatus } from "@/lib/api/subscription";

type StatusResponse = {
  subscription_is_active: boolean;
  status?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean | null;
};

type Phase = "active" | "pending" | "error";

export default function BillingSuccessPage() {
  const router = useRouter();

  // 「結果」の状態だけ持つ（checkingを消す）
  const [phase, setPhase] = useState<Phase>("pending");
  // 通信中フラグを別に持つ（ボタンの表示制御には使わない）
  const [isFetching, setIsFetching] = useState(true);

  const triesRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const [autoRetryDone, setAutoRetryDone] = useState(false);

  const clearRetryTimer = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };
  //   手動の「もう一度確認」ボタン
  const manualCheck = () => {
    triesRef.current = 0;
    setAutoRetryDone(false);
    clearRetryTimer();
    check();
  };

  const check = async () => {
    try {
      setIsFetching(true);

      const supabase = getSupabaseClient();
      if (!supabase) {
        setPhase("error");
        return;
      }

      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) {
        setPhase("error");
        return;
      }

      const res = await fetch("/api/subscription/status", {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        setPhase("error");
        return;
      }

      // const data2 = (await res.json()) as StatusResponse;
      // 2/21✅ ここを共通関数に置き換え（FastAPI:8000 を叩く）
      const data2 = await fetchSubscriptionStatus();

      if (data2.subscription_is_active) {
        clearRetryTimer();
        setPhase("active");
        return; // 自動で飛ばさない
      }

      // 反映待ち
      setPhase("pending");

      // 自動リトライ（最大10回、3秒おき）
      if (triesRef.current < 10) {
        triesRef.current += 1;
        clearRetryTimer(); // ←多重タイマー防止
        timerRef.current = window.setTimeout(() => check(), 3000);
      } else {
        clearRetryTimer(); // ← 止める
        setAutoRetryDone(true);
      }
    } catch {
      setPhase("error");
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    check();
    return () => clearRetryTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const title =
    phase === "active"
      ? "購入が反映されました"
      : phase === "error"
        ? "確認に失敗しました"
        : "お支払いを確認中";

  const description =
    phase === "active"
      ? "お支払いが反映されました。\nそのまま旅を続けられます。"
      : phase === "error"
        ? "確認に失敗しました。\n通信状況を確認して、もう一度お試しください。"
        : "反映まで数十秒かかることがあります。\nしばらくそのままお待ちください。";

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  // 余白を phase で切り替える
  const cardPadding = phase === "active" ? "p-8" : "p-7";

  return (
    <>
      {(phase === "pending" || phase === "error") && (
        <button
          onClick={goBack}
          className="fixed left-5 top-[88px] z-20 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-700"
        >
          <ChevronLeft className="h-4 w-4" />
          前の画面に戻る
        </button>
      )}

      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-start pt-28 px-5">
        <div
          className={[
            "w-full rounded-2xl border border-zinc-200 bg-white shadow-sm",
            cardPadding,
          ].join(" ")}
        >
          <div className="pl-3 sm:pl-4 py-2">
            <p className="text-[11px] tracking-wide text-zinc-400">
              Stripeより戻りました
            </p>
            <h1 className="mt-2 text-lg font-medium text-zinc-900 ">{title}</h1>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-700">
              {description}
            </p>
          </div>
          {/* pending: スピナー */}
          {phase === "pending" && (
            <>
              <div className="mt-5 pb-6 flex justify-center items-center gap-2 text-xs text-zinc-400">
                <div className="h-3 w-3 animate-spin rounded-full border border-zinc-200 border-t-zinc-400 opacity-70" />
                <span>確認しています…</span>
              </div>

              {autoRetryDone && (
                <div className="px-0 py-5">
                  <Button
                    onClick={manualCheck}
                    disabled={isFetching}
                    className="w-full"
                  >
                    もう一度確認する
                  </Button>
                </div>
              )}
            </>
          )}
          {/* error: 再試行 */}
          {phase === "error" && (
            <div className="mt-8">
              <Button
                onClick={manualCheck}
                disabled={isFetching}
                className="w-full"
              >
                再試行
              </Button>
            </div>
          )}

          {/* active: 完了表示 + 続ける */}
          {phase === "active" && (
            <>
              <div className="mt-6 flex items-center gap-2 text-sm text-zinc-700">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-zinc-300">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </span>
                <span>お支払いが完了しました</span>
              </div>

              <div className="mt-10">
                <Button onClick={goBack} className="w-full">
                  旅を続ける
                </Button>
              </div>

              <p className="mt-4 text-xs text-zinc-500">
                すぐに反映されない場合は、少し時間をおいて再度ご確認ください。
              </p>
            </>
          )}
        </div>

        {/* 戻るは pending / error のときだけ */}
      </main>
    </>
  );
}
