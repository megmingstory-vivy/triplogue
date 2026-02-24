// app/(app)/trips/page.tsx など（あなたの構成に合わせて）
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
  const d = new Date(started_at);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  return `${y}年${m}月`;
}

export default function TripsPage() {
  //--- state ---//
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  //--- router / params ---//
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  //--- 旅終了トースト用 archived=1 を検知 ---//
  useEffect(() => {
    if (searchParams.get("archived") === "1") {
      setToastMessage("旅を終了しました");
      setToastVisible(true);

      const params = new URLSearchParams(searchParams.toString());
      params.delete("archived");
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

          // 今は generated_at を暫定的に表示用へ
          started_at: c.generated_at ?? null,

          //  APIが返してきた値を使う
          thumbnail_url: c.thumbnail_url_w1200 ?? null,

          // バックエンドの has_updates_since_generated をUI用に
          needs_update: c.has_updates_since_generated,
        }));

        if (!cancelled) {
          setTrips(mapped);
        }
      } catch (e) {
        console.error(e);
        if (!cancelled) {
          setTrips([]);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PageContainer>
      <header className="pt-4">
        <div className="flex items-center justify-between gap-3">
          <p className="pl-3 text-[12px] text-zinc-400">これまでの旅の記録</p>
        </div>
      </header>

      <section className="mt-6 space-y-7 px-3">
        {loading && (
          <div className="text-[12px] text-zinc-400">読み込み中…</div>
        )}
        {!loading && trips.length === 0 && (
          <div className="text-[12px] text-zinc-400">旅がありません</div>
        )}

        {trips.map((trip) => {
          const status = toUIStatus(trip);

          return (
            <TripListCard
              key={trip.id}
              id={trip.id}
              title={trip.title ?? "無題の旅"}
              dateLabel={toMonthLabel(trip.started_at)}
              thumbnailUrl={trip.thumbnail_url ?? null}
              status={status}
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
