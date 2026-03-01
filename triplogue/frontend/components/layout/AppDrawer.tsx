"use client";

import { CreditCard, List, LogOut, NotebookPen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import CloseButton from "../ui/CloseButton";

type Props = {
  open: boolean; // ドロワーが開いているか閉じているか、外から状態をもらう
  onClose: () => void; // 閉じる処理も外からもらう
  onLogout?: () => void; // ログアウト処理を外から渡せるように
  isSubscribed?: boolean;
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
  right,
}: {
  href: string;
  label: React.ReactNode; // ← string から ReactNode に
  icon: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  right?: React.ReactNode; // ← 右側表示を追加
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

      <span className="flex min-w-0 flex-1 items-center justify-between">
        <span className="truncate">{label}</span>
        {right ? <span className="ml-3 shrink-0">{right}</span> : null}
      </span>
    </Link>
  );
}

export default function AppDrawer({
  open,
  onClose,
  onLogout,
  isSubscribed,
}: Props) {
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
        <div className="border-b border-zinc-200">
          <div className="h-[calc(70px+env(safe-area-inset-top))]">
            <div className="flex h-full items-end px-4">
              <div className="flex h-14 w-full items-center justify-between">
                <div className="text-[17px] text-[#4A443B] font-jenson font-light tracking-[0.03em]">
                  Triplogue
                </div>
                <CloseButton onClick={onClose} />
              </div>
            </div>
          </div>
        </div>

        {/* ナビ + フッター */}
        <div className="flex h-[calc(100%-70px-env(safe-area-inset-top))] flex-col">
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
              right={
                isSubscribed === true ? (
                  <span className="flex items-center gap-1 text-[12px] text-zinc-500">
                    <span
                      className="inline-block h-2 w-2 rounded-full"
                      style={{ backgroundColor: "#5E6229" }}
                    />
                    利用中
                  </span>
                ) : null
              }
            />

            {/* アカウント：MVPでは表示しない */}
          </nav>

          {/* ログアウト（下固定） */}
          <div className="mt-auto border-t p-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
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
