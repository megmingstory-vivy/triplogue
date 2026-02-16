"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight, MapPinPlus, Plus, ImagePlus } from "lucide-react";
import Toast from "@/components/ui/Toast";
import Button from "@/components/ui/button";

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
    <main className="mx-auto min-h-dvh max-w-[680px] px-4 pb-10 lg:px-6">
      {/* Header */}
      {/* <header className="pt-6">
        <div className="space-y-1">
          <h1 className="text-[18px] font-semibold text-zinc-900">記録</h1>
          <p className="text-[13px] text-zinc-500">
            旅の途中で残したいものを、静かに積み上げる
          </p>
        </div>
      </header> */}

      {/*--- 状態でUIを丸ごと入れ替えるスイッチ ---*/}
      {/* {currentTrip ? (A) : (B)} */}
      {/* currentTrip が存在するなら A なければ B を表示*/}
      <section className="mt-6">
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
      </section>

      <Toast
        message={toastMessage}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
    </main>
  );
}

function SubLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-1 text-[13px] text-zinc-500 hover:text-zinc-700"
    >
      {children}
      <ChevronRight className="h-4 w-4 text-zinc-400 transition group-hover:text-zinc-600" />
    </Link>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      {children}
    </div>
  );
}

function EmptyState({ onStartTrip }: { onStartTrip: () => void }) {
  return (
    <div className="space-y-4">
      <Card>
        <div className="text-[15px] font-semibold text-zinc-900">
          進行中の旅がありません
        </div>
        <p className="mt-2 text-[13px] text-zinc-500">
          新しい旅をはじめると、記録ができます
        </p>
      </Card>

      <Button type="button" onClick={onStartTrip}>
        <span className="inline-flex items-center justify-center gap-2">
          <Plus className="h-4 w-4" />
          新しい旅をはじめる
        </span>
      </Button>

      <div className="pt-1">
        <SubLink href="/trips">過去の旅を見る</SubLink>
      </div>
    </div>
  );
}

function ActiveTrip({ trip }: { trip: Trip }) {
  const title = trip.title ?? "旅 #n";

  return (
    <div className="space-y-4">
      <Card>
        <div className="text-[12px] text-zinc-500">現在の旅</div>
        <div className="mt-1 text-[15px] font-semibold text-zinc-900">
          {title}
        </div>
        <div className="mt-2 text-[12px] text-zinc-500">最終更新: たった今</div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          onClick={() => alert("現在地にピン（未実装）")}
          className="py-3"
        >
          <span className="inline-flex items-center justify-center gap-2">
            <MapPinPlus className="h-4 w-4" />
            現在地にピン
          </span>
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={() => alert("写真を取り込む（未実装）")}
          className="py-3"
        >
          <span className="inline-flex items-center justify-center gap-2">
            <ImagePlus className="h-4 w-4" />
            写真を取り込む
          </span>
        </Button>
      </div>

      <div className="pt-1">
        <SubLink href="/trips">過去の旅を見る</SubLink>
      </div>
    </div>
  );
}
