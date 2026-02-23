"use client";

import Button from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export default function BillingCancelPage() {
  const router = useRouter();

  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const goPlans = () => router.replace("/plans");

  // success と揃える
  const cardPadding = "p-7";

  const title = "お支払いは完了していません";
  const description =
    "決済はキャンセルされました。\nプラン画面から、いつでもやり直せます。";

  return (
    <>
      <button
        onClick={goBack}
        className="fixed left-5 top-[88px] z-20 inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-700"
      >
        <ChevronLeft className="h-4 w-4" />
        前の画面に戻る
      </button>

      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-start pt-28 px-5">
        <div
          className={[
            "w-full rounded-2xl border border-zinc-200 bg-white shadow-sm",
            cardPadding,
          ].join(" ")}
        >
          {/* 文章だけ左余白（successと同じ） */}
          <div className="pl-3 sm:pl-4 py-2">
            <p className="text-[11px] tracking-wide text-zinc-400">
              Stripeより戻りました
            </p>

            <h1 className="mt-2 text-lg font-medium text-zinc-900">{title}</h1>

            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-zinc-700">
              {description}
            </p>
          </div>

          {/* 状態表示（スピナーじゃなくて軽い丸＋テキスト） */}
          <div className="mt-5 pb-6 flex justify-center items-center gap-2 text-xs text-zinc-400">
            <span className="h-2.5 w-2.5 rounded-full border border-zinc-300" />
            <span>購入は確定していません</span>
          </div>

          <div className="px-0 py-5 ">
            <Button onClick={goPlans} className="w-full">
              プランへ戻る
            </Button>
          </div>
        </div>
      </main>
    </>
  );
}
