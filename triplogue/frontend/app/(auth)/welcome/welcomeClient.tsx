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
          <svg
            width="32"
            height="14"
            viewBox="0 0 32 14"
            className="text-[#2F3438]"
          >
            <path
              d="M2 11 H30"
              stroke="currentColor"
              strokeWidth="1.1"
              strokeLinecap="round"
            />
            <path
              d="M12 11 L16 7 L20 11"
              stroke="currentColor"
              strokeWidth="1.1"
              fill="none"
              strokeLinecap="round"
            />
          </svg>

          <h1 className="mt-2 text-xl font-medium tracking-wide text-[#2F3438]">
            Triplogue
          </h1>

          <p className="mt-1 text-base tracking-[-0.01em] leading-relaxed text-[#4A4F54]">
            あなたの旅を、ひとつの物語に。
          </p>
        </div>
      </div>

      {/* 下部CTA */}
      <div className="mx-auto mt-auto w-full max-w-sm pb-20 pt-8 text-center">
        <button
          type="button"
          onClick={onStart}
          className={[
            "w-full rounded-2xl border border-black/5 bg-white/70 backdrop-blur-sm py-3",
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
          className="mt-4 text-[13px] text-[#4A4F54]/60 hover:text-[#2F3438] transition"
        >
          アカウントを作成する
        </button>
      </div>
    </div>
  );
}
