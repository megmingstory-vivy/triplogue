"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function WelcomeClient() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  const onStart = () => {
    if (leaving) return;
    setLeaving(true);
    window.setTimeout(() => {
      router.push("/login");
    }, 300); // 0.3s フェードアウト
  };

  return (
    <div
      className={[
        "min-h-screen px-6",
        "flex flex-col", // ← これが本体
        "transition-opacity duration-300 ease-out",
        leaving ? "opacity-0" : "opacity-100",
      ].join(" ")}
    >
      {/* 上寄せブロック */}
      <div className="mx-auto w-full max-w-sm pt-[30vh]">
        <div className="flex flex-col items-center text-center drop-shadow-[0_2px_16px_rgba(0,0,0,0.08)]">
          <h1 className="text-[#4A443B] font-jenson font-light text-[28px] tracking-[0.03em]">
            Triplogue
          </h1>

          <p className="mt-2 text-[15px] leading-relaxed text-[#5B5852] leading-loose">
            数ヶ月後、 数年後、 あの旅を思い出すとき
            <br />
            文章があなたを静かに導く。
          </p>
        </div>
      </div>

      {/* 下部CTA */}
      <div className="mx-auto mt-auto w-full max-w-sm pb-20 pt-8 text-center">
        <button
          type="button"
          onClick={onStart}
          className={[
            "w-full rounded-2xl border border-black/5 text-[#5B5852] bg-white/70 backdrop-blur-sm py-3",
            "shadow-[0_8px_24px_rgba(0,0,0,0.08)]",
            "transition hover:shadow-[0_8px_24px_rgba(0,0,0,0.07)]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/10",
          ].join(" ")}
        >
          はじめる
        </button>

        <button
          type="button"
          onClick={() => router.push("/signup")}
          className="mt-4 text-[13px] text-[#5B5852] hover:text-[#2F3438] transition"
        >
          アカウントを作成する
        </button>
      </div>
    </div>
  );
}
// [#5B5852]
