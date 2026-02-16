import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";

import Button from "@/components/ui/button";
import PageContainer from "@/components/layout/PageContainer";
import Card from "@/components/ui/Card";
import CardLink from "@/components/ui/CardLink";

type TripStatus = "readable" | "waiting" | "active";

const trips: { id: number; title: string; status: TripStatus }[] = [
  { id: 1, title: "鎌倉旅行", status: "readable" },
  { id: 2, title: "ヨーロッパ旅行", status: "waiting" },
  { id: 3, title: "小樽散歩", status: "active" },
];

function statusBadge(status: TripStatus) {
  switch (status) {
    case "readable":
      return {
        text: "読める",
        className: "bg-zinc-100 text-zinc-700 ring-zinc-200",
      };
    case "waiting":
      return {
        text: "文章化待ち",
        className: "bg-zinc-50 text-zinc-600 ring-zinc-200",
      };
    case "active":
      return {
        text: "進行中",
        className: "bg-zinc-50 text-zinc-600 ring-zinc-200",
      };
  }
}

export default function TripsPage() {
  return (
    <PageContainer>
      <header className="pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="pl-0.5 text-[12px] text-zinc-400">これまでの旅の記録</p>

          <Link href="/trips/new" className="shrink-0">
            <Button type="button">
              <span className="inline-flex items-center gap-2">
                <Plus className="h-4 w-4" />
                旅を作る
              </span>
            </Button>
          </Link>
        </div>
      </header>

      <section className="mt-6 space-y-3">
        {trips.map((trip) => {
          const badge = statusBadge(trip.status);

          return (
            <CardLink key={trip.id} href={`/trips/${trip.id}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-semibold text-zinc-900">
                      {trip.title}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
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

                    <ChevronRight className="h-4 w-4 text-zinc-400 transition group-hover:text-zinc-600" />
                  </div>
                </div>
              </div>
            </CardLink>
          );
        })}
      </section>
    </PageContainer>
  );
}
