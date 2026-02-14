export default function ReaderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="min-h-dvh bg-white text-zinc-900">{children}</div>;
}
