// components\trips\TripListCard.tsx
"use client";

import { ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import Card from "@/components/ui/Card";

type TripStatusUI = "readable" | "waiting" | "active" | "needs_update";

export type TripListCardProps = {
  id: string;
  title: string;
  dateLabel: string | null; // "2025年10月" など
  thumbnailUrl: string | null;
  status: TripStatusUI;
  created_at?: string | null;
};

function badgeFor(status: TripStatusUI) {
  switch (status) {
    case "readable":
      return {
        text: "読める",
        className: "bg-white/70 text-zinc-800 ring-zinc-300",
      };
    case "waiting":
      return {
        text: "文章化待ち",
        className: "bg-white/70 text-zinc-800 ring-zinc-300",
      };
    case "active":
      return {
        text: "進行中",
        className: "bg-zinc-900/70 !text-white ring-white/20 backdrop-blur-md",
      };
    case "needs_update":
      return {
        text: "更新あり",
        className: "bg-amber-900/70 text-amber-100 ring-amber-800",
      };
  }
}

function ctaFor(status: TripStatusUI) {
  switch (status) {
    case "readable":
      return "読む";
    case "waiting":
      return "まとめる";
    case "active":
      return "編集する";
    case "needs_update":
      return "更新する";
  }
}

function hrefFor(id: string, status: TripStatusUI) {
  // 方針：active は編集へ直行、それ以外は読むへ
  if (status === "active") return `/trips/${id}/edit`;
  return `/read/trips/${id}`;
}

export default function TripListCard({
  id,
  title,
  dateLabel,
  thumbnailUrl,
  status,
}: TripListCardProps) {
  const badge = badgeFor(status);
  const cta = ctaFor(status);
  const href = hrefFor(id, status);

  const hasThumb = Boolean(thumbnailUrl);

  return (
    <Link href={href} className="block">
      <Card
        noPadding
        className={[
          "p-0 overflow-hidden",
          hasThumb ? "min-h-[270px]" : "min-h-[170px]",
        ].join(" ")}
      >
        <div className="relative">
          {/* Badge (右上・内側固定) */}
          <span
            className={[
              "absolute right-3 top-3 z-10",
              "inline-flex items-center rounded-full px-2.5 py-1",
              "text-[11px] font-medium ring-1 ring-inset backdrop-blur-sm",
              "bg-white/70 text-zinc-800 ring-zinc-200",
              badge.className,
            ].join(" ")}
          >
            {badge.text}
          </span>

          {/* Thumbnail */}

          {hasThumb && (
            <div className="relative w-full aspect-[16/9]">
              <Image
                src={thumbnailUrl as string}
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 640px"
                className="object-cover"
                priority={false}
              />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="px-4 pt-4 pb-4">
          <div className="min-w-0">
            <div className="truncate text-[15px] font-semibold text-zinc-900">
              {title}
            </div>
            {dateLabel && (
              <div className="mt-1 text-[12px] text-stone-600">{dateLabel}</div>
            )}
          </div>

          {/* CTA (カード下部・左揃え) */}
          <div className="mt-3 flex items-center justify-end">
            <div className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[13px] text-zinc-500 hover:bg-zinc-50 active:bg-zinc-100">
              <span>{cta}</span>
              <ChevronRight className="h-4 w-4 text-zinc-300" />
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}
