"use client";

import { useEffect } from "react";

type Props = {
  message: string; // 1.表示する文字
  visible: boolean; // 2.表示するかどうか
  onClose: () => void; // 3.閉じるための関数（外からもらう）
  duration?: number; // 4.オプション
};

export default function Toast({
  message,
  visible,
  onClose,
  duration = 1800,
}: Props) {
  useEffect(() => {
    if (!visible) return; // visible が falseなら何もしない

    const timer = setTimeout(() => {
      onClose();
    }, duration); // duration ミリ秒後に onClose を実行する

    return () => clearTimeout(timer); // メモリリーク対策
  }, [visible, duration, onClose]); // この3つのどれかが変わったら effect を再実行

  if (!visible) return null; // null を返すと、何も描画しない

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100]">
      <div
        className="
          w-fit
          max-w-[90vw]
          min-w-[260px]
          rounded-2xl
          border border-gray-300
          bg-white
          px-6 py-3
          text-[14px] font-medium
          text-gray-800
          text-center
          whitespace-nowrap
          shadow-[0_4px_12px_rgba(0,0,0,0.06)]
        "
      >
        {message}
      </div>
    </div>
  );
}
