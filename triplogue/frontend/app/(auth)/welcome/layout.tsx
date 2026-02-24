// app/(auth)/welcome/layout.tsx
import type { ReactNode } from "react";
import AuthBackground from "../_components/AuthBackground";

export default function WelcomeLayout({ children }: { children: ReactNode }) {
  return <AuthBackground overlay={0.6}>{children}</AuthBackground>;
}
