// app/(app)/trips/[tripId]/edit/_components/ConfirmDeleteModal.tsx

//--- ピンの削除確認モーダル（ピン編集モーダル・アクションメニュー内 ）---//

"use client";

import Button from "@/components/ui/button";

export default function ConfirmDeleteModal({
  open,
  disabled,
  title = "ピンを削除しますか？",
  description = "この操作は取り消せません。",
  onClose,
  onConfirm,
}: {
  open: boolean;
  disabled: boolean;
  title?: string;
  description?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-5">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="text-[15px] font-semibold text-zinc-900">{title}</div>

        <div className="mt-3 text-[13px] leading-6 text-zinc-500">
          {description}
        </div>

        <div className="mt-8 flex justify-end gap-2">
          <div className="w-[160px]">
            <Button
              variant="primary"
              className="w-full rounded-xl px-4 py-3 text-[13px]"
              onClick={onClose}
            >
              キャンセル
            </Button>
          </div>

          <div className="w-[160px]">
            <Button
              variant="destructive"
              className="w-full rounded-xl px-4 py-3 text-[13px]"
              onClick={onConfirm}
              disabled={disabled}
            >
              削除する
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
