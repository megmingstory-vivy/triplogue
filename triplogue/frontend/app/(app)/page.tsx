"use client";

import Link from "next/link";
import { useState } from "react";
import Toast from "@/components/ui/Toast";

type Trip = {
  id: string;
  title: string | null;
  updatedAt: string;
};

export default function HomePage() {
  // 仮: あとでAPI接続に置き換える
  const [currentTrip, setCurrentTrip] = useState<Trip | null>(null);
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (message: string) => {
    setToastMessage(message);
    setToastVisible(true);
  };

  return (
    <div className="p-4 space-y-6">
      <header className="space-y-1">
        <h2 className="text-lg font-semibold">記録</h2>
        <p className="text-sm text-gray-500">
          旅の途中で残したいものを、静かに積み上げる
        </p>
      </header>

      {/*--- 状態でUIを丸ごと入れ替えるスイッチ ---*/}
      {/* {currentTrip ? (A) : (B)} */}
      {/* currentTrip が存在するなら A なければ B を表示*/}
      {currentTrip ? (
        <ActiveTrip trip={currentTrip} />
      ) : (
        // 旅がないときだけ表示
        <EmptyState
          onStartTrip={() => {
            const newTrip: Trip = {
              id: crypto.randomUUID(),
              title: null,
              updatedAt: new Date().toISOString(),
            };

            setCurrentTrip(newTrip);
            showToast("旅を開始しました");
          }}
        />
      )}

      <Toast
        message={toastMessage}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
    </div>
  );
}

function EmptyState({ onStartTrip }: { onStartTrip: () => void }) {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-white p-6">
        <div className="text-base font-semibold">進行中の旅がありません</div>
        <p className="mt-2 text-sm text-gray-500">
          新しい旅をはじめると、記録ができます
        </p>
      </div>

      <button
        type="button"
        onClick={onStartTrip}
        className="h-12 w-full rounded-2xl bg-black text-white text-sm font-medium"
      >
        ＋ 新しい旅をはじめる
      </button>

      <Link
        href="/trips"
        className="text-sm text-gray-600 underline underline-offset-4 inline-block"
      >
        過去の旅を見る
      </Link>
    </div>
  );
}

function ActiveTrip({ trip }: { trip: Trip }) {
  const title = trip.title ?? "旅 #n";

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-white p-4">
        <div className="text-sm text-gray-500">現在の旅</div>
        <div className="mt-1 text-base font-semibold">{title}</div>
        <div className="mt-2 text-xs text-gray-500">最終更新: たった今</div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => alert("現在地にピン（未実装）")}
          className="h-12 rounded-2xl bg-black text-white text-sm font-medium"
        >
          ＋ 現在地にピン
        </button>

        <button
          type="button"
          onClick={() => alert("写真を取り込む（未実装）")}
          className="h-12 rounded-2xl border text-sm font-medium"
        >
          ＋ 写真を取り込む
        </button>
      </div>

      <Link
        href="/trips"
        className="text-sm text-gray-600 underline underline-offset-4 inline-block"
      >
        過去の旅を見る
      </Link>
    </div>
  );
}
