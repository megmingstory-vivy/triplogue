// components/trips/TripListCard.tsx
// 旅一覧カード

"use client";

import Image from "next/image";
import Link from "next/link";
import Card from "../ui/Card";

type TripStatusUI = "readable" | "waiting" | "active" | "needs_update";

type TripListCardProps = {
  id: string;
  title: string;
  dateLabel: string | null; // "2025年10月" など
  thumbnailUrl: string | null;
  status: TripStatusUI;
};

function badgeFor(status: TripStatusUI) {
  switch (status) {
    case "readable":
      return {
        text: "読める",
        className: "bg-zinc-100 text-zinc-600 ring-zinc-200",
      };
    case "needs_update":
      return {
        text: "更新あり",
        className: "bg-zinc-100 text-zinc-600 ring-zinc-200",
      };
    case "waiting":
      return {
        text: "準備中",
        className: "bg-zinc-100 text-zinc-600 ring-zinc-200",
      };
    case "active":
      return {
        text: "準備中",
        className: "bg-zinc-100 text-zinc-600 ring-zinc-200",
      };
  }
}

function ctaFor(status: TripStatusUI) {
  // ここは遷移先をあなたの導線に合わせて調整
  switch (status) {
    case "readable":
      return { text: "読む", href: (id: string) => `/read/trips/${id}` };
    case "waiting":
      // まとめる: 生成フローへ（確認→ローディング→読む へ）
      return {
        text: "まとめる",
        href: (id: string) => `/trips/${id}/generate`,
      };
    case "needs_update":
      return {
        text: "更新する",
        href: (id: string) => `/trips/${id}/generate`,
      };
    case "active":
      return { text: "更新する", href: (id: string) => `/trips/${id}/edit` };
  }
}

export default function TripListCard(props: TripListCardProps) {
  const { id, title, dateLabel, thumbnailUrl, status } = props;
  const badge = badgeFor(status);
  const cta = ctaFor(status);

  return (
    <Card noPadding>
      {/* バッジ：常に右上・内側 */}
      <div className="absolute right-3 top-3 z-10">
        <span
          className={[
            "inline-flex items-center rounded-full px-2.5 py-1",
            "text-[11px] font-medium ring-1 ring-inset",
            "backdrop-blur-[1px]",
            badge.className,
          ].join(" ")}
        >
          {badge.text}
        </span>
      </div>

      {/* サムネ（あれば上部に横長） */}
      {thumbnailUrl ? (
        <div className="relative h-[130px] w-full">
          <Image
            src={thumbnailUrl}
            alt=""
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 600px"
            priority={false}
          />
          {/* 写真の上にうっすら紙の膜（Triplogueの紙感） */}
          <div className="absolute inset-0 bg-white/10" />
        </div>
      ) : null}

      {/* コンテンツ：タイトル開始位置・日付・CTA位置を揃える */}
      <div className="px-4 pb-4 pt-4">
        <div className="min-w-0">
          <div className="truncate text-[15px] font-semibold text-zinc-900">
            {title}
          </div>

          <div className="mt-1 text-[12px] text-zinc-500">
            {dateLabel ?? " "}
          </div>
        </div>

        {/* CTA：カード下部・左揃え（全てテキスト） */}
        <div className="mt-4">
          <Link
            href={cta.href(id)}
            className={[
              "inline-flex items-center",
              "text-[13px] text-zinc-500 hover:text-zinc-800",
              "transition-colors",
            ].join(" ")}
          >
            {cta.text}
          </Link>
        </div>
      </div>
    </Card>
  );
}
