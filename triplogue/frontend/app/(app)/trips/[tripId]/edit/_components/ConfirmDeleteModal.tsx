// app/(app)/trips/[tripId]/edit/_components/ConfirmDeleteModal.tsx

//--- ピンの削除確認モーダル（ピン編集モーダル・アクションメニュー内 ）---//

"use client";

import CloseButton from "@/components/ui/CloseButton";

type Props = {
  open: boolean;
  title?: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export default function ConfirmDeleteModal({
  open,
  title = "ピンを削除しますか？",
  description = "この操作は取り消せません。",
  confirmText = "削除する",
  cancelText = "キャンセル",
  loading,
  onConfirm,
  onClose,
}: Props) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60]">
      {/* overlay */}
      <button
        type="button"
        className="absolute inset-0 bg-black/30"
        onClick={onClose}
        aria-label="close"
      />

      {/* dialog */}
      <div className="absolute left-1/2 top-1/2 w-[92%] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-4 shadow-lg">
        <div className="flex items-start justify-between">
          <div className="text-[14px] font-semibold text-zinc-800">{title}</div>
          <CloseButton onClick={onClose} label="close modal" />
        </div>

        <p className="mt-2 text-[13px] text-zinc-600">{description}</p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13px] text-zinc-700 hover:bg-zinc-50"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </button>

          <button
            type="button"
            className="rounded-xl bg-red-600 px-3 py-2 text-[13px] font-medium text-white hover:bg-red-700 disabled:opacity-50"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? "削除中…" : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
