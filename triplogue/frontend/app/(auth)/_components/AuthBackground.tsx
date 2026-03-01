// app/(auth)/_components/AuthBackground.tsx
import Image from "next/image";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  overlay?: number; // 0.82〜0.92 推奨
  dimTop?: boolean;
  tint?: { r: number; g: number; b: number };
};

export default function AuthBackground({
  children,
  overlay = 0.9,
  tint = { r: 243, g: 241, b: 236 },
  dimTop = false,
}: Props) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* 背景画像 */}
      <Image
        src="/images/entry-bg.jpg"
        alt=""
        fill
        priority
        className="absolute inset-0 -z-20 object-cover object-[50%_18%]"
      />

      {/* ベースのオーバーレイ */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background: `
      linear-gradient(
        to bottom,
        rgba(240,236,226,0.7) 0%,
        rgba(238,233,220,0.6) 45%,
        rgba(236,231,218,0.55) 100%
      )
    `,
        }}
      />

      {/* コンテンツ */}
      <main className="relative z-10 min-h-screen">{children}</main>
    </div>
  );
}
