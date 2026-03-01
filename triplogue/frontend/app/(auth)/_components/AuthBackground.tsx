// app/(auth)/_components/AuthBackground.tsx
import Image from "next/image";
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
};

export default function AuthBackground({ children }: Props) {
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
