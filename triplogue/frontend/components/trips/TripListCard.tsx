// components\trips\TripListCard.tsx
"use client";

import Card from "@/components/ui/Card";
import { ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";

type TripStatusUI = "readable" | "waiting" | "active" | "needs_update";

export type TripListCardProps = {
  id: string;
  title: string;
  dateLabel: string | null; // "2025年10月" など
  thumbnailUrl: string | null;
  status: TripStatusUI;
  created_at?: string | null;
  priority?: boolean;
};

function badgeFor(status: TripStatusUI) {
  switch (status) {
    case "readable":
      return {
        text: "読める",
        className: "bg-white/70 text-zinc-800 ring-zinc-300 backdrop-blur-md",
      };
    case "waiting":
      return {
        text: "文章化待ち",
        className: "bg-white/70 text-zinc-800 ring-zinc-300 backdrop-blur-md",
      };
    case "active":
      return {
        text: "進行中",
        className:
          "!bg-[#5E6229] !text-[#F5F5F0] ring-[#4F5323] backdrop-blur-md",
      };
    case "needs_update":
      return {
        text: "更新あり",
        className:
          "!bg-amber-700 bg-opacity-30 !text-[#F5F5F0] ring-amber-800 backdrop-blur-md",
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
  priority = false,
}: TripListCardProps) {
  const badge = badgeFor(status);
  const cta = ctaFor(status);
  const href = hrefFor(id, status);

  const hasThumb = Boolean(thumbnailUrl);

  // キャッシュ
  const thumbSrc = useMemo(() => {
    if (!thumbnailUrl) return null;

    // すでにフルURLならそのまま
    if (/^https?:\/\//i.test(thumbnailUrl)) {
      return thumbnailUrl;
    }

    // key（w1200/xxx.jpg）の場合は public URL に変換
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!base) return null;

    return `${base.replace(/\/$/, "")}/storage/v1/object/public/photos/${thumbnailUrl}`;
  }, [thumbnailUrl]);

  return (
    <Link href={href} className="block">
      <Card
        noPadding
        className={[
          "p-0 overflow-hidden",
          // プレースホルダ無しなら min-h は不要 or 小さめでOK
          hasThumb ? "min-h-[270px]" : "min-h-[140px]",
        ].join(" ")}
      >
        {/* Header (thumb only) */}
        <div className="relative">
          {/* Badge on image (thumbありのときだけ) */}
          {/* {hasThumb && (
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
          )} */}

          {hasThumb && (
            <div className="relative w-full aspect-[16/9]">
              <Image
                src={thumbSrc as string}
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 640px"
                className="object-cover"
                priority={priority}
              />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="px-4 pb-4 pt-4">
          {/* Badge in body (thumbなしのときだけ) */}
          {!hasThumb && (
            <div className="mb-3 flex justify-end">
              {/* <span
                className={[
                  "inline-flex items-center rounded-full px-2.5 py-1",
                  "text-[11px] font-medium ring-1 ring-inset backdrop-blur-sm",
                  "bg-white/70 text-zinc-800 ring-zinc-200",
                  badge.className,
                ].join(" ")}
              >
                {badge.text}
              </span> */}
            </div>
          )}

          {/* 旅タイトルと日付 */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[15px] font-semibold text-zinc-900">
                {title}
              </div>
              {dateLabel && (
                <div className="mt-1 text-[12px] text-zinc-600">
                  {dateLabel}
                </div>
              )}
            </div>

            <span
              className={[
                "inline-flex items-center rounded-full px-2.5 py-1",
                "text-[11px] font-medium ring-1 ring-inset backdrop-blur-sm",
                "bg-white/70 text-zinc-800 ring-zinc-200",
                badge.className,
              ].join(" ")}
            >
              {badge.text}
            </span>
          </div>

          {/* CTA */}
          <div className="mt-4 pt-3 border-t border-zinc-100 flex items-center justify-between">
            <span className="text-[13px] text-zinc-500">{cta}</span>
            <ChevronRight className="h-4 w-4 mr-1 text-zinc-500" />
          </div>
        </div>
      </Card>
    </Link>
  );
}
