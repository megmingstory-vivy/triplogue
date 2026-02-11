"use client";

import { useState } from "react";
import AppDrawer from "./AppDrawer";

type Props = {
  title: string;
};

// - open → 今の状態（true/false）
// - setOpen → 状態を変更する関数
// - 初期値は false（閉じている）
export default function AppHeader({ title }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="h-14 px-4 flex items-center border-b bg-white sticky top-0 z-10">
        <button
          type="button"
          className="mr-4"
          onClick={() => setOpen(true)} // ボタンが押されたらopen を true にする
          aria-label="メニュー" // アクセシビリティ対応
        >
          ☰
        </button>

        <h1 className="text-base font-semibold">{title}</h1>
      </header>

      {/* AppDrawer との接続 */}
      {/* Drawer側で onClick={onClose}が呼ばれると、open が false になる。 */}
      <AppDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}
