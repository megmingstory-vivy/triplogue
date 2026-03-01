"use client";

import PageContainer from "@/components/layout/PageContainer";
import TripListCard from "@/components/trips/TripListCard";
import Toast from "@/components/ui/Toast";
import { getTrips } from "@/lib/api/trips";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type Trip = {
  id: string;
  title: string | null;
  status: "active" | "archived";
  has_generated_text?: boolean;
  started_at?: string | null;
  thumbnail_url?: string | null;
  needs_update?: boolean;
};

type TripStatusUI = "readable" | "waiting" | "active" | "needs_update";

function toUIStatus(trip: Trip): TripStatusUI {
  if (trip.needs_update) return "needs_update";
  if (trip.status === "active") return "active";
  return trip.has_generated_text ? "readable" : "waiting";
}

function toMonthLabel(started_at: string | null | undefined) {
  if (!started_at) return null;
  const s = started_at.includes(" ")
    ? started_at.replace(" ", "T")
    : started_at;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}年${d.getMonth() + 1}月`;
}

export default function TripsClient() {
  //--- router / params ---//
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  //--- state ---//
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  //--- 旅終了トースト用 archived=1 を検知 ---//
  useEffect(() => {
    if (searchParams.get("archived") !== "1") return;

    setToastMessage("旅を終了しました");
    setToastVisible(true);

    const params = new URLSearchParams(searchParams.toString());
    params.delete("archived");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [searchParams, router, pathname]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { trips: cards } = await getTrips();

        const mapped: Trip[] = (cards ?? []).map((c) => ({
          id: c.id,
          title: c.title ?? null,
          status: c.status,
          has_generated_text: c.has_generated_text,
          started_at: c.created_at ?? null,
          thumbnail_url: c.thumbnail_url_w1200 ?? null,
          needs_update: c.has_updates_since_generated,
        }));

        if (!cancelled) setTrips(mapped);
      } catch (e) {
        console.error(e);
        if (!cancelled) setTrips([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PageContainer>
      <header className="pt-4">
        <p className="pl-3 text-[12px] text-zinc-400">これまでの旅の記録</p>
      </header>

      <section className="mt-6 space-y-5 px-3">
        {loading && (
          <div className="text-[12px] text-zinc-400">読み込み中…</div>
        )}

        {!loading && trips.length === 0 && (
          <div className="text-[12px] text-zinc-400">旅がありません</div>
        )}

        {/* 旅タイトル作成 */}
        {trips.map((trip, index) => {
          const month = toMonthLabel(trip.started_at);
          const displayTitle = trip.title ?? (month ? `${month}の旅` : "旅");

          return (
            <TripListCard
              key={trip.id}
              id={trip.id}
              title={displayTitle}
              dateLabel={month}
              thumbnailUrl={trip.thumbnail_url ?? null}
              status={toUIStatus(trip)}
              priority={index === 0} // LCP(1番上のカードを最優先)
            />
          );
        })}
      </section>

      <Toast
        message={toastMessage}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
    </PageContainer>
  );
}
