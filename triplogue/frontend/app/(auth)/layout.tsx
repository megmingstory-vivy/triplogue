// app/(auth)/layout.tsx
import type { ReactNode } from "react";
import AuthBackground from "./_components/AuthBackground";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <AuthBackground overlay={0.6}>{children}</AuthBackground>;
}
