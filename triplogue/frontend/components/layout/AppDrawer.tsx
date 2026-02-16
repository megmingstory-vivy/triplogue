"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, NotebookPen, List, CreditCard, LogOut } from "lucide-react";

type Props = {
  open: boolean; // ドロワーが開いているか閉じているか、外から状態をもらう
  onClose: () => void; // 閉じる処理も外からもらう
  onLogout?: () => void; // ログアウト処理を外から渡せるように（MVPなら後でOK）
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-2 pb-2 pt-4 text-[11px] font-medium text-zinc-400">
      {children}
    </div>
  );
}

function DrawerLink({
  href,
  label,
  icon,
  active,
  onClick,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={[
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
        "transition-colors",
        active ? "bg-zinc-100 text-zinc-900" : "text-zinc-700 hover:bg-zinc-50",
      ].join(" ")}
    >
      <span className="text-zinc-500">{icon}</span>
      <span>{label}</span>
    </Link>
  );
}

export default function AppDrawer({ open, onClose, onLogout }: Props) {
  const pathname = usePathname();

  return (
    <>
      {/* オーバーレイ（クリックで閉じる） */}
      {open && (
        <button
          type="button"
          aria-label="Close drawer overlay"
          className="fixed inset-0 z-20 bg-black/30 backdrop-blur-[2px]"
          onClick={onClose}
        />
      )}

      {/* ドロワー */}
      <aside
        className={[
          "fixed left-0 top-0 z-30 h-full w-72 bg-white shadow-xl",
          "transform transition-transform duration-300",
          open ? "translate-x-0" : "-translate-x-full",
        ].join(" ")}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="text-sm font-semibold">Triplogue</div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
            aria-label="Close drawer"
          >
            <X size={18} />
          </button>
        </div>

        {/* ナビ + フッター（ログアウト固定） */}
        <div className="flex h-[calc(100%-52px)] flex-col">
          <nav className="px-3 py-2">
            <SectionTitle>旅</SectionTitle>

            {/* 記録（現在のページ） */}
            <DrawerLink
              href="/"
              label="記録"
              icon={<NotebookPen size={18} />}
              active={pathname === "/"}
              onClick={onClose}
            />

            {/* 旅一覧 */}
            <DrawerLink
              href="/trips"
              label="旅一覧"
              icon={<List size={18} />}
              active={pathname.startsWith("/trips")}
              onClick={onClose}
            />

            <SectionTitle>その他</SectionTitle>

            {/* プラン・支払い */}
            <DrawerLink
              href="/plans"
              label="プラン・支払い"
              icon={<CreditCard size={18} />}
              active={pathname.startsWith("/plans")}
              onClick={onClose}
            />

            {/* アカウント：MVPでは表示しない */}
          </nav>

          {/* ログアウト（下固定） */}
          {/* ログアウト（下固定） */}
          <div className="mt-auto border-t p-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout?.();
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100"
            >
              <LogOut size={18} />
              ログアウト
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
