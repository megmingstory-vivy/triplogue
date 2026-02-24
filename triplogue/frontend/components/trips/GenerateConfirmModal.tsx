// components\trips\GenerateConfirmModal.tsx
"use client";

type Props = {
  open: boolean;
  disabled: boolean;
  onClose: () => void;
  onConfirm: () => void;
};

export default function GenerateConfirmModal({
  open,
  disabled,
  onClose,
  onConfirm,
}: Props) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-5"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="text-[15px] font-semibold text-zinc-900">
          旅をまとめますか？
        </div>

        <div className="mt-3 text-[13px] leading-6 text-zinc-600">
          写真と記録から旅を文章にまとめます。
          <br />
          <span className="text-zinc-500">
            内容はあとで何度でも更新できます。
          </span>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1.5 text-[13px] text-zinc-600 hover:bg-zinc-50 active:bg-zinc-100"
          >
            戻る
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={disabled}
            className="rounded-full border border-zinc-300 px-3 py-1.5 text-[13px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            まとめる
          </button>
        </div>
      </div>
    </div>
  );
}
