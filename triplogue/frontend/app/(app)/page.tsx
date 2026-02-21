// frontend/app/(app)/page.tsx

//----- TOPページ -----//
// activeな旅がない場合 → 旅を始めるボタン →　activeな旅がある場合の画面へ
// activeな旅がある場合 → ピンをおく・写真を取り込むボタン

"use client";

import { ImagePlus, MapPinPlus, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { createTrip, getActiveTrip } from "@/lib/api/trips";

import PhotoBottomSheet from "@/components/photo/PhotoBottomSheet";
import PhotoImportOverlay from "@/components/photo/PhotoImportOverlay";
import { usePhotoImportFlow } from "@/components/photo/usePhotoImportFlow";
import PinBottomSheet from "@/components/pin/PinBottomSheet";

import PageContainer from "@/components/layout/PageContainer";
import Card from "@/components/ui/Card";
import SubLink from "@/components/ui/SubLink";
import Toast from "@/components/ui/Toast";
import Button from "@/components/ui/button";

type Trip = {
  id: string;
  status: "active" | "archived";
  title: string | null;
  generated_at?: string | null;
  has_generated_text?: boolean;
  has_updates_since_generated?: boolean;
};

// POST /api/trips 用（tripは必ずある）
type CreateTripResponse = { trip: Trip };

//-----------------------//
//        TOPページ
//-----------------------//
export default function HomePage() {
  // ---- state ----
  const [currentTrip, setCurrentTrip] = useState<Trip | null>(null);
  const [booting, setBooting] = useState(true); // booting（初回復元中）

  const [pinOpen, setPinOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);

  const onImported = async () => {
    // MVP：ここでは「編集ページへ行けば最新が見える」でもOKだけど
    // “記録ページでGETも走らせたい”ならここに pins 再取得を置く
    // まずは確認用ログだけでもOK
    console.log("imported! (Home)");
  };

  // PHOTO関連
  const {
    inputRef,
    open,
    stage,
    progress,
    result,
    openPicker,
    close,
    handleFiles,
    startImport,
  } = usePhotoImportFlow(currentTrip?.id ?? null, async () => {
    try {
      const res = await getActiveTrip();
      setCurrentTrip(res.trip);
    } catch (e) {
      console.error(e);
    }
  });

  // トースト関連
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  const [isCreating, setIsCreating] = useState(false);

  // ---- utils ----
  const showToast = (message: string) => {
    setToastMessage(message);
    setToastVisible(true);
  };

  // -------------------------------------------//
  // 初回だけ active を取得（GET /api/trips/active）//
  //--------------------------------------------//
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await getActiveTrip(); // token不要
        if (!cancelled) setCurrentTrip(res.trip);
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setBooting(false); // 初回ロード完了
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // ---- handlers ----
  // token取得 → POST → setCurrentTrip
  const onStartTrip = async () => {
    if (isCreating) return;

    setIsCreating(true);
    try {
      const res: CreateTripResponse = await createTrip(); // token不要
      setCurrentTrip(res.trip);
      showToast("旅を開始しました");
    } catch (e) {
      if (String(e).includes("missing_access_token"))
        showToast("ログインが必要です");
      else showToast("旅の作成に失敗しました");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <PageContainer className="flex flex-col">
      {/* 説明文 */}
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
          booting || !currentTrip
            ? "flex-1 flex items-start justify-center pt-28"
            : "mt-6"
        }
      >
        {booting ? (
          <BootPlaceholder />
        ) : currentTrip ? (
          <ActiveTrip
            trip={currentTrip}
            onOpenPin={() => {
              if (!currentTrip?.id) {
                showToast("進行中の旅がありません");
                return;
              }
              setPinOpen(true);
            }}
            onImportPhotos={() => setPhotoOpen(true)}
          />
        ) : (
          <EmptyState onStartTrip={onStartTrip} isCreating={isCreating} />
        )}
      </section>

      {/* 固定フッター */}
      <footer className="absolute bottom-0 left-0 right-0 pb-5 pr-5 flex justify-end">
        <SubLink href="/trips">過去の旅を見る</SubLink>
      </footer>

      {/* ピン追加ボトムシート */}
      <PinBottomSheet
        key={pinOpen ? "pin-open" : "pin-closed"}
        open={pinOpen}
        onClose={() => setPinOpen(false)}
        onSaved={(msg) => showToast(msg ?? "保存しました")}
        tripId={currentTrip?.id ?? ""}
      />
      {/* Photo追加ボトムシート */}
      <PhotoBottomSheet
        open={photoOpen}
        onClose={() => setPhotoOpen(false)}
        onSubmit={async (file, oneLiner, position) => {
          await startImport([file], oneLiner, position?.lat, position?.lng);
        }}
      />

      {/* 進捗/結果 overlay */}
      <PhotoImportOverlay
        open={open}
        stage={stage}
        progress={progress}
        result={result}
        onClose={close}
        onReopenPicker={openPicker} // 写真をもう一度選ぶ
      />

      {/* トースト */}
      <Toast
        message={toastMessage}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
    </PageContainer>
  );
}

function BootPlaceholder() {
  return (
    <div className="w-full space-y-4">
      <div className="space-y-2 text-center">
        <div className="h-5 w-44 mx-auto rounded bg-zinc-100 animate-pulse" />
        <div className="h-4 w-64 mx-auto rounded bg-zinc-100 animate-pulse" />
      </div>
      <div className="mx-auto max-w-[420px] h-12 rounded-full bg-zinc-100 animate-pulse" />
    </div>
  );
}

//------------------------//
//   activeな旅がない場合.   //
//------------------------//
function EmptyState({
  onStartTrip,
  isCreating,
}: {
  onStartTrip: () => void;
  isCreating: boolean;
}) {
  return (
    <div className="w-full space-y-4">
      <div className="space-y-2 text-center">
        <div className="text-[15px] font-semibold text-zinc-900">
          進行中の旅がありません
        </div>
        <p className="text-[13px] text-zinc-500">
          新しい旅をはじめると、記録ができます
        </p>
      </div>

      <div className="mx-auto max-w-[420px]">
        <Button type="button" onClick={onStartTrip} disabled={isCreating}>
          <span className="inline-flex items-center justify-center gap-2">
            <Plus className="h-4 w-4" />
            {isCreating ? "作成中…" : "新しい旅をはじめる"}
          </span>
        </Button>
      </div>
    </div>
  );
}

//-------------------------//
//    activeな旅がある場合.   //
//-------------------------//
function ActiveTrip({
  trip,
  onOpenPin,
  onImportPhotos,
}: {
  trip: Trip;
  onOpenPin: () => void;
  onImportPhotos: () => void;
}) {
  const title = trip.title ?? "旅";

  return (
    <div className="space-y-4">
      <Link href={`/trips/${trip.id}/edit`} className="block">
        <Card className="transition hover:shadow-md active:scale-[0.99]">
          <div className="text-[12px] text-zinc-500">現在の旅</div>
          <div className="mt-1 text-[15px] font-semibold text-zinc-900">
            {title}
          </div>
          {/* <div className="mt-2 text-[12px] text-zinc-500">
            最終更新: たった今
          </div> */}
        </Card>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Button type="button" onClick={onOpenPin}>
          <span className="inline-flex items-center justify-center gap-2">
            <MapPinPlus className="h-4 w-4" />
            現在地にピン
          </span>
        </Button>

        <Button type="button" onClick={onImportPhotos}>
          <span className="inline-flex items-center justify-center gap-2">
            <ImagePlus className="h-4 w-4" />
            写真を取り込む
          </span>
        </Button>
      </div>
    </div>
  );
}

// variant="ghost"
