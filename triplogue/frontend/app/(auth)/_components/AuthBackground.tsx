// app/(auth)/_components/AuthBackground.tsx
import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  overlay?: number; // 0.82〜0.92 推奨
  dimTop?: boolean; // 上部だけ少し読みやすくする（welcome向け）
  tint?: { r: number; g: number; b: number };
};

export default function AuthBackground({
  children,
  overlay = 0.9, // ← デフォルトはフォーム向けに
  tint = { r: 243, g: 241, b: 236 },
  dimTop = false,
}: Props) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* 背景画像 */}
      <img
        src="/images/entry-bg.jpg"
        alt=""
        className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_18%]"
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
