// TripEditClient.tsx（クライアントコンポーネント）
//--- 役割：編集UI全部 ---//
// ・カルーセル snap
// ・mapPreviewPinId / activePinId
// ・URLクエリでモーダル開閉
// ・写真アップロード進捗
// ・トースト

"use client";

import { Plus } from "lucide-react";
import { useRef, useState } from "react";

export default function TripEditClient({ tripId }: { tripId: string }) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const dummyPins = [1, 2, 3];

  const handleScroll = () => {
    const el = carouselRef.current;
    if (!el) return;

    const scrollLeft = el.scrollLeft;
    const width = el.clientWidth;
    const index = Math.round(scrollLeft / width);

    setCurrentIndex(index);
  };

  return (
    <main className="mx-auto min-h-dvh max-w-[680px] px-4 pb-10 lg:px-6">
      {/* Header */}
      <header className="py-4">
        <div className="flex items-center gap-2">
          <h1 className="text-[16px] font-semibold text-zinc-900">旅詳細</h1>
          <span className="rounded-full border border-zinc-200 bg-white px-2 py-[2px] text-[11px] text-zinc-500">
            編集
          </span>
        </div>
      </header>

      {/* Map strip (placeholder) */}
      <section className="rounded-xl border border-zinc-200 bg-zinc-50">
        <div className="aspect-[16/6] w-full rounded-xl flex items-center justify-center text-[12px] text-zinc-400">
          MAP（placeholder）
        </div>
      </section>

      {/* Upload CTA (lucide) */}
      <div className="mt-3">
        <button
          type="button"
          className="inline-flex items-center gap-1 text-[13px] text-zinc-500 hover:text-zinc-700"
          onClick={() => {
            // TODO: 後で実装（Supabase upload）
            alert("写真追加（未実装）");
          }}
        >
          <Plus size={14} strokeWidth={2} />
          写真を追加
        </button>
      </div>

      {/* Pins list */}
      <section className="mt-6">
        <div className="mb-2 flex items-end justify-between">
          <h2 className="text-[13px] font-medium text-zinc-800">ピン一覧</h2>
        </div>

        <div className="relative">
          {/* fade */}
          <div className="pointer-events-none absolute left-0 top-3 bottom-8 w-10 bg-gradient-to-r from-zinc-50 to-transparent" />
          <div className="pointer-events-none absolute right-0 top-3 bottom-8 w-10 bg-gradient-to-l from-zinc-50 to-transparent" />

          <div
            ref={carouselRef}
            onScroll={handleScroll}
            className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [-webkit-overflow-scrolling:touch]"
          >
            {dummyPins.map((n) => (
              <div key={n} className="w-full shrink-0 snap-center px-4 pb-2">
                <div className="mx-auto max-w-[620px] rounded-2xl border border-zinc-200 bg-white p-3">
                  <div className="mb-2 text-[12px] text-zinc-500">Day1 昼</div>

                  <div className="flex h-[160px] items-center justify-center rounded-xl bg-zinc-100 text-[12px] text-zinc-400">
                    PHOTO #{n}
                  </div>

                  <div className="mt-3">
                    <div className="text-[13px] font-medium text-zinc-900">
                      場所名
                    </div>
                    <div className="mt-1 text-[13px] text-zinc-600">
                      ひとこと…
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-2 text-center text-[12px] text-zinc-400">
            {currentIndex + 1} / {dummyPins.length}
          </div>
        </div>
      </section>
    </main>
  );
}
