// components/plans/PlansModal.tsx
//----- プラン詳細 Modalカード -----//

"use client";

import { useEffect } from "react";
import Button from "@/components/ui/Button";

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

      <div className="relative w-full max-w-[420px] rounded-3xl bg-zinc-50 px-8 py-10 shadow-sm">
        <div className="space-y-6 text-center">
          <h2 className="text-[16px] leading-[1.8] text-zinc-900">{title}</h2>

          {description && (
            <div className="space-y-4 text-[15px] leading-[1.8] text-zinc-600">
              {description}
            </div>
          )}

          <div className="pt-2 text-[14px] text-zinc-500">{priceLabel}</div>

          <div className="pt-6 space-y-3">
            <Button onClick={onConfirm}>読む体験を続ける</Button>

            <Button variant="ghost" onClick={onClose}>
              あとで考える
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
