"use client";

import { getSupabaseClient } from "@/lib/supabase/client";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import AppDrawer from "@/components/layout/AppDrawer";
import AppHeader from "@/components/layout/AppHeader";
import { fetchSubscriptionStatus } from "@/lib/api/subscription"; // パス確認
import { useEffect } from "react";

function getTitle(pathname: string) {
  if (pathname === "/") return "記録";
  if (pathname === "/trips") return "旅一覧";
  if (/^\/trips\/[^/]+\/edit$/.test(pathname)) return "編集";
  if (/^\/trips\/[^/]+$/.test(pathname)) return "旅詳細";
  if (pathname === "/plans") return "プラン";
  return "";
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const title = getTitle(pathname);
  const [isSubscribed, setIsSubscribed] = useState<boolean | undefined>(
    undefined,
  );

  useEffect(() => {
    let mounted = true;

    fetchSubscriptionStatus()
      .then((data) => {
        if (mounted) {
          setIsSubscribed(data.subscription_is_active);
        }
      })
      .catch(() => {
        if (mounted) {
          setIsSubscribed(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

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
        isSubscribed={isSubscribed}
      />

      <div className="min-h-dvh bg-zinc-50 overflow-x-hidden">{children}</div>
    </div>
  );
}
