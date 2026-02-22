// app/(app)/trips/[tripId]/edit/_components/ArchiveTripModal.tsx
// 旅を終えるモーダル

"use client";

import Button from "@/components/ui/button";

export default function ArchiveTripModal({
  open,
  disabled,
  onClose,
  onConfirm,
}: {
  open: boolean;
  disabled: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-5">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="text-[15px] font-semibold text-zinc-900">
          この旅をここで区切りますか？
        </div>

        <div className="mt-3 text-[13px] leading-6 text-zinc-500">
          進行中の旅を終了します。
          <br />
          <span className="text-zinc-500">
            あとから文章としてまとめられます。
          </span>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" className="px-3 py-2" onClick={onClose}>
            戻る
          </Button>
          <Button
            className="!w-auto px-4 py-2 text-zinc-800"
            onClick={onConfirm}
            disabled={disabled}
          >
            終える
          </Button>
        </div>
      </div>
    </div>
  );
}
