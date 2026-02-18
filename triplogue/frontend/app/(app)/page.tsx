// frontend/app/(app)/page.tsx

//----- TOPページ -----//
// activeな旅がない場合 → 旅を始めるボタン →　activeな旅がある場合の画面へ
// activeな旅がある場合 → ピンをおく・写真を取り込むボタン

"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPinPlus, Plus, ImagePlus } from "lucide-react";

import { createTrip } from "@/lib/api/trips";
import Toast from "@/components/ui/Toast";
import Button from "@/components/ui/button";
import PageContainer from "@/components/layout/PageContainer";
import SubLink from "@/components/ui/SubLink";
import Card from "@/components/ui/Card";

type Trip = {
  id: string;
  title: string | null;
  updated_at?: string | null;
};

export default function HomePage() {
  const [currentTrip, setCurrentTrip] = useState<Trip | null>(null);
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (message: string) => {
    setToastMessage(message);
    setToastVisible(true);
  };

  return (
    <PageContainer
      className={
        currentTrip ? "flex flex-col" : "flex flex-col overflow-hidden"
      }
    >
      {/* 説明文（Tripsと揃える） */}
      <header className="pt-4">
        <p className="pl-3 text-[13px] text-zinc-500">
          旅の途中で残したいものを、静かに積み上げる
        </p>
      </header>

      {/*--- 状態でUIを丸ごと入れ替えるスイッチ ---*/}
      {/* {currentTrip ? (A) : (B)} */}
      {/* currentTrip が存在するなら A なければ B を表示*/}
      <section
        className={
          currentTrip ? "mt-6" : "flex-1 flex items-start justify-center pt-28"
        }
      >
        {currentTrip ? (
          <ActiveTrip trip={currentTrip} />
        ) : (
          <EmptyState
            onStartTrip={() => {
              const newTrip: Trip = {
                id: crypto.randomUUID(),
                title: null,
                updated_at: new Date().toISOString(),
              };
              setCurrentTrip(newTrip);
              showToast("旅を開始しました");
            }}
          />
        )}
      </section>

      {/* ここが固定位置（状態に影響されない） */}
      <footer className="absolute bottom-0 left-0 right-0 pb-5 pr-5 flex justify-end">
        <SubLink href="/trips">過去の旅を見る</SubLink>
      </footer>

      <Toast
        message={toastMessage}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
    </PageContainer>
  );
}

function EmptyState({ onStartTrip }: { onStartTrip: () => void }) {
  return (
    <div className="w-full space-y-4">
      {/* カード無し */}
      <div className="space-y-2 text-center">
        <div className="text-[15px] font-semibold text-zinc-900">
          進行中の旅がありません
        </div>
        <p className="text-[13px] text-zinc-500">
          新しい旅をはじめると、記録ができます
        </p>
      </div>

      <div className="mx-auto max-w-[420px]">
        <Button type="button" onClick={onStartTrip}>
          <span className="inline-flex items-center justify-center gap-2">
            <Plus className="h-4 w-4" />
            新しい旅をはじめる
          </span>
        </Button>
      </div>
    </div>
  );
}

function ActiveTrip({ trip }: { trip: Trip }) {
  const title = trip.title ?? "旅 #n";

  return (
    <div className="space-y-4">
      <Link href={`/trips/${trip.id}/edit`} className="block">
        <Card className="transition hover:shadow-md active:scale-[0.99]">
          <div className="text-[12px] text-zinc-500">現在の旅</div>
          <div className="mt-1 text-[15px] font-semibold text-zinc-900">
            {title}
          </div>
          <div className="mt-2 text-[12px] text-zinc-500">
            最終更新: たった今
          </div>
        </Card>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Button type="button" onClick={() => alert("現在地にピン（未実装）")}>
          <span className="inline-flex items-center justify-center gap-2">
            <MapPinPlus className="h-4 w-4" />
            現在地にピン
          </span>
        </Button>

        <Button
          type="button"
          // variant="ghost"
          onClick={() => alert("写真を取り込む（未実装）")}
        >
          <span className="inline-flex items-center justify-center gap-2">
            <ImagePlus className="h-4 w-4" />
            写真を取り込む
          </span>
        </Button>
      </div>
    </div>
  );
}
