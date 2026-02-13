"use client";
import Link from "next/link";

type Props = {
  open: boolean; // ドロワーが開いているか閉じているか、外から状態をもらう
  onClose: () => void; // 閉じる処理も外からもらう
};

export default function AppDrawer({ open, onClose }: Props) {
  return (
    <>
      {/* オーバーレイ */}
      {open && (
        <div className="fixed inset-0 bg-black/30 z-20" onClick={onClose} />
      )}

      {/* ドロワー */}
      <aside
        className={`fixed top-0 left-0 h-full w-64 bg-white shadow-lg z-30 transform transition-transform duration-300 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="p-4 font-semibold border-b">Triplogue</div>

        <nav className="p-4 space-y-4 text-sm">
          {/* onClick={onClose} を付けて、遷移と同時にドロワーを閉じる */}
          <Link
            href="/trips"
            className="cursor-pointer hover:opacity-70 block"
            onClick={onClose}
          >
            旅一覧
          </Link>

          <div className="cursor-pointer hover:opacity-70">プラン・支払い</div>

          <div className="cursor-pointer hover:opacity-70">アカウント</div>

          <div className="text-red-500 cursor-pointer hover:opacity-70">
            ログアウト
          </div>
        </nav>
      </aside>
    </>
  );
}
