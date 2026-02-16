"use client";

import { useState } from "react";
import AppHeader from "@/components/layout/AppHeader";
import AppDrawer from "@/components/layout/AppDrawer";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader title="Triplogue" onMenuClick={() => setOpen(true)} />

      <AppDrawer open={open} onClose={() => setOpen(false)} />

      <main className="flex-1 bg-zinc-50">{children}</main>
    </div>
  );
}
