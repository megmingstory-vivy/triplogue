// components/plans/PlansModal.tsx
//----- プラン詳細 Modalカード -----//

"use client";

import Button from "@/components/ui/button";
import { useEffect } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title?: string;
  description?: React.ReactNode;
  priceLabel?: string;
};

export default function PlansModal({
  open,
  onClose,
  onConfirm,
  title = "この体験を続けますか？",
  description,
  priceLabel = "月額 ¥480",
}: Props) {
  // Escキーで閉じる（一応PC利用も想定して）
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 px-4">
      {/* 背景クリック */}
      <button
        type="button"
        aria-label="閉じる"
        onClick={onClose}
        className="absolute inset-0"
      />

      <div className="relative w-full max-w-[420px] rounded-3xl bg-white px-8 pt-10 pb-5 shadow-sm">
        <div className="space-y-6 text-center">
          <h2 className="text-[16px] leading-[1.8] text-zinc-900">
            {title ?? "この体験を続けますか？"}
          </h2>

          <div className="space-y-4 text-[15px] leading-[1.8] text-zinc-600">
            {description ?? (
              <>
                <p>
                  Triplogueでは、旅の記録を
                  <br />
                  文章として読み返すことができます。
                </p>
                <p>文章は、何度でも生成できます。</p>
              </>
            )}
          </div>

          {/* 行動セクション */}
          <div className="pt-6 border-t border-zinc-200/70">
            <div className="text-[13px] text-zinc-500">
              {priceLabel ?? "月額 ¥480"}
            </div>

            <div className="mt-6 space-y-3">
              <Button onClick={onConfirm} className="w-full">
                読む体験を続ける
              </Button>

              <Button variant="ghost" onClick={onClose}>
                あとで考える
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
