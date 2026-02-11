import AppHeader from "@/components/layout/AppHeader";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <AppHeader title="Triplogue" />
      <main className="flex-1">{children}</main>
    </div>
  );
}
