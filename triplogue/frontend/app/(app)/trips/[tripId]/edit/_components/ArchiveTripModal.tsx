// app/(app)/trips/[tripId]/edit/_components/ArchiveTripModal.tsx
// 旅を区切るモーダル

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
          この旅をここで終えますか？
        </div>

        <div className="mt-3 text-[13px] leading-6 text-zinc-500">
          あとから文章としてまとめられます。
          <br />
          終了後も、記録は編集できます。
        </div>

        <div className="mt-8 flex justify-end gap-2">
          <div className="w-[160px]">
            <Button
              variant="outline"
              className="w-full rounded-xl px-4 py-3 text-[13px]"
              onClick={onClose}
            >
              戻る
            </Button>
          </div>

          <div className="w-[160px]">
            <Button
              variant="primary"
              className="w-full rounded-xl px-4 py-3 text-[13px] 
                 bg-zinc-800 !text-white 
                 hover:bg-zinc-700 active:bg-zinc-950"
              onClick={onConfirm}
              disabled={disabled}
            >
              終える
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
