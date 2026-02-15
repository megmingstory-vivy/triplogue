"use client";

import { Plus, X, MapPin, ArrowLeft, ArrowRight } from "lucide-react";

export default async function TripEditPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  return (
    <main className="mx-auto max-w-[720px] px-4 pb-10">
      {/* Header */}
      <header className="py-4">
        <h1 className="text-[15px] font-medium text-zinc-900">
          旅詳細（編集モード）
        </h1>
        <p className="mt-1 text-[12px] text-zinc-500">tripId: {tripId}</p>
      </header>

      {/* Map strip (placeholder) */}
      <section className="rounded-xl border border-zinc-200 bg-zinc-50">
        <div className="flex h-[140px] items-center justify-center text-[12px] text-zinc-400">
          MAP（placeholder）
        </div>
      </section>

      {/* Upload CTA (placeholder) */}
      <div className="mt-4">
        <button
          type="button"
          className="inline-flex items-center gap-1 text-[13px] text-zinc-500 hover:text-zinc-800 transition-colors"
          onClick={() => {
            alert("写真追加（未実装）");
          }}
        >
          <Plus size={14} strokeWidth={2} />
          写真を追加
        </button>
      </div>

      {/* Pins list (placeholder) */}
      <section className="mt-6">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-[13px] font-medium text-zinc-800">ピン一覧</h2>
          <span className="text-[12px] text-zinc-400">12 / 50</span>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4">
          <p className="text-[13px] text-zinc-500">
            ここにカルーセル（snap）とPinCard一覧が入ります（次ステップ）。
          </p>
        </div>
      </section>
    </main>
  );
}
