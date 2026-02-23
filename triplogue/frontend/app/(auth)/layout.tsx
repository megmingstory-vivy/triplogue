// export default function AuthLayout({
//   children,
// }: {
//   children: React.ReactNode;
// }) {
//   return (
//     <div className="min-h-screen flex items-center justify-center bg-zinc-50">
//       {children}
//     </div>
//   );
// }
// app/(auth)/layout.tsx

// app/(auth)/layout.tsx
import type { ReactNode } from "react";
import AuthBackground from "./_components/AuthBackground";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthBackground overlay={0.6}>{children}</AuthBackground>;
}
