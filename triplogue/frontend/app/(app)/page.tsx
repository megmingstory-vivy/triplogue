// frontend/app/(app)/page.tsx

//----- TOPページ -----//
// activeな旅がない場合 → 旅を始めるボタン →　activeな旅がある場合の画面へ
// activeな旅がある場合 → ピンをおく・写真を取り込むボタン

"use client";

import { ImagePlus, MapPinPlus, Plus } from "lucide-react";
import Image from "next/image";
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
  thumbnail_url?: string | null;
  thumbnail_url_w1200?: string | null;
};

// POST /api/trips 用（tripは必ずある）
type CreateTripResponse = { trip: Trip };

// helper(w1200)
function isHttpUrl(s: string) {
  return /^https?:\/\//i.test(s);
}

function toPhotosPublicUrlIfKey(s: string) {
  if (!s) return s;
  if (isHttpUrl(s)) return s;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return s;
  return `${base.replace(/\/$/, "")}/storage/v1/object/public/photos/${s.replace(
    /^\//,
    "",
  )}`;
}
//-----------------------//
//        TOPページ
//-----------------------//
export default function HomePage() {
  // ---- state ----
  const [currentTrip, setCurrentTrip] = useState<Trip | null>(null);
  const [booting, setBooting] = useState(true); // booting（初回復元中）

  const [pinOpen, setPinOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);

  // PHOTO関連
  const { open, stage, progress, result, openPicker, close, startImport } =
    usePhotoImportFlow(currentTrip?.id ?? null, async () => {
      try {
        const res = await getActiveTrip();
        console.log("activeTrip:", res.trip); // ← 追加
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
        console.log("activeTrip:", res.trip); // ← 追加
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
    <PageContainer className="flex min-h-[100dvh] flex-col pb-[calc(20px+env(safe-area-inset-bottom))]">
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
      <footer className="absolute bottom-0 left-0 right-0 pb-10 pr-8 flex justify-end">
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
    <div className="w-full max-w-[420px] text-center">
      <div className="space-y-2">
        <div className="text-[16px] font-semibold text-zinc-900">
          進行中の旅がありません
        </div>
        <p className="mx-auto max-w-[280px] text-[14px] text-zinc-500">
          新しい旅をはじめると、記録ができます
        </p>
      </div>

      <div className="mt-20">
        <Button
          type="button"
          onClick={onStartTrip}
          disabled={isCreating}
          className="w-full rounded-full px-10 py-3 text-[14px]"
        >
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
  const thumbRaw = trip.thumbnail_url_w1200 ?? trip.thumbnail_url ?? null; // w1200優先
  const thumb = thumbRaw ? toPhotosPublicUrlIfKey(thumbRaw) : null;

  return (
    <div className="space-y-4">
      <Link href={`/trips/${trip.id}/edit`} className="block">
        <Card className="overflow-hidden transition hover:shadow-md active:scale-[0.99]">
          {/* サムネ（ある時だけ） */}
          {thumb && (
            <div className="relative w-full aspect-[16/5]">
              <Image
                src={thumb}
                alt=""
                fill
                sizes="(max-width: 640px) 100vw, 640px"
                className="object-cover"
                priority={true} // LCP
              />
              {/* 写真を主張させすぎない薄膜 */}
              <div className="absolute inset-0 bg-white/20" />
            </div>
          )}

          <div className="p-5">
            <div className="text-[12px] text-zinc-500">現在の旅</div>
            <div className="mt-1 text-[15px] font-semibold text-zinc-900">
              {title}
            </div>
          </div>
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
