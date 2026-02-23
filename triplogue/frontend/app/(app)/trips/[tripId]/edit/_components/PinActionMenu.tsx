// app/(app)/trips/[tripId]/edit/_components/PinActionMenu.tsx

//--- アクションメニュー（ピン編集モーダル内）---//
// ・位置を編集（未実装）
// ・削除
// ・（将来）順番を入れ替え
// ・（将来）写真差し替え

"use client";

import { MoreVertical, Trash2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Props = {
  onEditLocation: () => void;
  onDelete: () => void;
};

export default function PinActionMenu({ onEditLocation, onDelete }: Props) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  // DOMが使えるか（SSR中は false）
  const canUseDOM = typeof document !== "undefined";

  // 開いた時にボタン位置からメニュー座標を計算
  useLayoutEffect(() => {
    if (!open) return;
    const el = btnRef.current;
    if (!el) return;

    const r = el.getBoundingClientRect();
    const menuW = 176; // w-44 ≒ 11rem = 176px
    const offset = 8;

    // 右揃え（ボタン右端に合わせる）
    let left = r.right - menuW;
    let top = r.bottom + offset;

    // 画面外にはみ出すときの保険
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    left = Math.max(8, Math.min(left, vw - menuW - 8));
    // 下にはみ出すなら上に出す（簡易）
    const menuH = 96; // だいたい（項目数増えるなら計算してもOK）
    if (top + menuH > vh - 8) {
      top = r.top - offset - menuH;
    }

    setPos({ top, left });
  }, [open]);

  // 外側クリックで閉じる
  useEffect(() => {
    if (!open) return;

    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t)) return;
      if (menuRef.current?.contains(t)) return;
      setOpen(false);
    };

    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open, canUseDOM]);

  const menu = (
    <div
      ref={menuRef}
      style={{ position: "fixed", top: pos.top, left: pos.left, zIndex: 9999 }}
      className="w-44 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg"
      role="menu"
    >
      <button
        type="button"
        className="block w-full px-3 py-2 text-left text-[13px] text-zinc-800 hover:bg-zinc-50"
        onClick={() => {
          setOpen(false);
          onEditLocation();
        }}
        role="menuitem"
      >
        位置を編集
      </button>

      <div className="h-px bg-zinc-100" />

      <button
        type="button"
        className="flex w-full items-center gap-1 px-3 py-2 text-left text-[13px] font-medium text-red-600 hover:bg-red-50"
        onClick={() => {
          setOpen(false);
          onDelete();
        }}
        role="menuitem"
      >
        <Trash2 size={14} className="shrink-0" />
        削除
      </button>
    </div>
  );

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100"
        aria-label="ピン操作メニュー"
        aria-expanded={open}
      >
        <MoreVertical size={18} />
      </button>

      {canUseDOM && open ? createPortal(menu, document.body) : null}
    </>
  );
}
