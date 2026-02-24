// components\trips\TripListCard.tsx
"use client";

import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

import Card from "@/components/ui/Card";

type TripStatusUI = "readable" | "waiting" | "active" | "needs_update";

export type TripListCardProps = {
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
    case "waiting":
      return {
        text: "文章化待ち",
        className: "bg-zinc-100 text-zinc-600 ring-zinc-200",
      };
    case "active":
      return {
        text: "進行中",
        className: "bg-zinc-100 text-zinc-600 ring-zinc-200",
      };
    case "needs_update":
      return {
        text: "更新あり",
        className: "bg-zinc-100 text-zinc-600 ring-zinc-200",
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
              "text-[11px] font-medium ring-1 ring-inset backdrop-blur-[1px]",
              badge.className,
            ].join(" ")}
          >
            {badge.text}
          </span>

          {/* Thumbnail */}
          {hasThumb && (
            <div className="relative h-[132px] w-full">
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
              <div className="mt-1 text-[12px] text-zinc-500">{dateLabel}</div>
            )}
          </div>

          {/* CTA (カード下部・左揃え) */}
          <div className="mt-5 flex items-center justify-between">
            <div className="text-[13px] text-zinc-500">{cta}</div>
            <ChevronRight className="h-4 w-4 text-zinc-300" />
          </div>
        </div>
      </Card>
    </Link>
  );
}
