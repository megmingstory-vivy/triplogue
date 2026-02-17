"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase/client";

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
  const router = useRouter();
  const title = getTitle(pathname);

  const handleLogout = async () => {
    // 先にUIを閉じる（体感が良い）
    setOpen(false);

    try {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
    } finally {
      // 成功/失敗に関わらずログインへ
      router.replace("/login");
      router.refresh();
    }
  };

  return (
    <div>
      <AppHeader title={title} onMenuClick={() => setOpen(true)} />

      <AppDrawer
        open={open}
        onClose={() => setOpen(false)}
        onLogout={handleLogout}
      />

      <div className="min-h-dvh bg-zinc-50 overflow-x-hidden">{children}</div>
    </div>
  );
}
