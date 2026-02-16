"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import AppHeader from "@/components/layout/AppHeader";
import AppDrawer from "@/components/layout/AppDrawer";

function getTitle(pathname: string) {
  if (pathname === "/") return "記録";
  if (pathname === "/trips") return "旅一覧";
  if (/^\/trips\/[^/]+\/edit$/.test(pathname)) return "編集";
  if (/^\/trips\/[^/]+$/.test(pathname)) return "旅詳細";
  if (pathname === "/plans") return "プラン";
  return "Triplogue";
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const title = getTitle(pathname);

  return (
    <div>
      <AppHeader title={title} onMenuClick={() => setOpen(true)} />

      <AppDrawer open={open} onClose={() => setOpen(false)} />

      {/* ページ側が <main ...> を持つ前提 */}
      <div className="min-h-dvh bg-zinc-50 overflow-x-hidden">{children}</div>
    </div>
  );
}
