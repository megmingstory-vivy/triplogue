"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

function PlansModal({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  // open が true のときだけEscで閉じる（便利さ）
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  //　モーダルが閉じたらイベントを削除
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 px-4">
      {/* 背景クリックで閉じる */}
      <button
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className="absolute inset-0"
      />

      <div className="relative w-full max-w-[420px] rounded-3xl bg-zinc-50 px-8 py-10 shadow-sm">
        <div className="space-y-6 text-center">
          <h2 className="text-[16px] leading-[1.8] text-zinc-900">
            この体験を続けますか？
          </h2>

          <div className="space-y-4 text-[15px] leading-[1.8] text-zinc-600">
            <p>
              Triplogueでは、旅の記録を
              <br />
              文章として読み返すことができます。
            </p>

            <p>文章は、何度でも生成できます。</p>
          </div>

          <div className="pt-2 text-[14px] text-zinc-500">月額 ¥480</div>

          <div className="pt-6 space-y-3">
            <button
              type="button"
              onClick={onConfirm}
              className="w-full rounded-full border border-zinc-300 bg-zinc-50 px-4 py-3 text-[14px] text-zinc-800 hover:bg-zinc-100 active:bg-zinc-200"
            >
              読む体験を続ける
            </button>

            <button
              type="button"
              onClick={onClose}
              className="text-[13px] text-zinc-500 hover:text-zinc-700"
            >
              あとで考える
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PlansPage() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // TODO: 決済実装が入るまでの仮動作
  const onConfirm = () => {
    setOpen(false);
    // ここを将来「購読開始API → 成功で読むページへ」などに差し替え
    router.push("/trips");
  };

  return (
    <div className="min-h-dvh bg-white text-zinc-900">
      <main className="mx-auto max-w-[640px] px-6 pt-32 pb-20 text-center">
        {/* 世界観 */}
        <h1 className="text-center text-[20px] font-normal leading-[1.8] text-zinc-900">
          旅を、文章として読む。
        </h1>

        <div className="mx-auto mt-12 max-w-[520px] text-center text-[16px] leading-[1.8] text-zinc-600">
          <p>
            数ヶ月後、 数年後、 あの旅を思い出すとき
            <br />
            文章があなたを静かに導く。
          </p>
        </div>

        {/* 行動 */}
        <div className="mx-auto mt-14 max-w-[320px]">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="w-full rounded-full border border-zinc-300 bg-zinc-50 px-4 py-3 text-[14px] text-zinc-800 hover:bg-zinc-100 active:bg-zinc-200"
          >
            読む体験を続ける
          </button>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => router.back()}
              className="text-[13px] text-zinc-500 hover:text-zinc-700"
            >
              あとで考える
            </button>
          </div>
        </div>
      </main>

      {/* Modal */}
      <PlansModal
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onConfirm}
      />
    </div>
  );
}
