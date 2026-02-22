// TripEditClient.tsx（クライアントコンポーネント）
//--- 役割：編集UI全部 ---//
// ・カルーセル snap
// ・mapPreviewPinId / activePinId
// ・URLクエリでモーダル開閉
// ・写真アップロード進捗
// ・トースト

"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import PhotoImportOverlay from "@/components/photo/PhotoImportOverlay";
import { usePhotoImportFlow } from "@/components/photo/usePhotoImportFlow";
import Button from "@/components/ui/button";

import CloseButton from "@/components/ui/CloseButton";
import Toast from "@/components/ui/Toast";
import { getPins, movePin, patchPin, type Pin } from "@/lib/api/pins";
import { archiveTrip } from "@/lib/api/trips";
import { getSupabaseClient } from "@/lib/supabase/client";
import ArchiveTripModal from "./_components/ArchiveTripModal";
import MapPanel from "./_components/MapPanel";
import TripTitleInlineEditor from "./_components/TripTitleInlineEditor";

export default function TripEditClient({
  tripId: _tripId,
}: {
  tripId: string;
}) {
  const carouselRef = useRef<HTMLDivElement>(null); // カルーセルのDOM（横スクロールするdiv）に直接アクセスするための“取っ手”
  const [currentIndex, setCurrentIndex] = useState(0); // 「いま何枚目を見てるか」を state で持つ
  const [pins, setPins] = useState<Pin[]>([]); // ダミーデータ削除して初期値を [] にする

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const [moving, setMoving] = useState(false);

  const runArchive = async () => {
    if (archiving) return;
    setArchiving(true);
    try {
      await archiveTrip(_tripId);
      // ここは仕様次第：TOPへ戻す or /trips に戻す
      router.push("/trips");
    } finally {
      setArchiving(false);
    }
  };

  //--- 旅タイトル編集 state ---//
  type Trip = {
    id: string;
    title: string | null;
  };
  const [trip, setTrip] = useState<Trip | null>(null);

  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (message: string) => {
    setToastMessage(message);
    setToastVisible(true);
  };

  const fetchPins = async (): Promise<Pin[]> => {
    if (!_tripId || _tripId === "undefined") return [];
    const rows = await getPins(_tripId); // ← as を消す
    setPins(rows);
    return rows;
  };
  const {
    inputRef: photoInputRef,
    open: photoOverlayOpen,
    stage: photoStage,
    progress: photoProgress,
    result: photoResult,
    openPicker: openPhotoPicker,
    close: closePhotoOverlay,
    handleFiles: handlePhotoFiles,
    // startImport を使うならそれでもOK（今回はまとめてなのでinputでOK）
  } = usePhotoImportFlow(_tripId, fetchPins, { allowMulti: true });

  //--- Trip取得 ---//
  const fetchTrip = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    const res = await fetch(`/api/trips/${_tripId}`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!res.ok) return;

    const json = await res.json();
    setTrip(json.trip);
  };

  useEffect(() => {
    fetchTrip();
  }, [_tripId]);

  // 「初回表示でもGET /pins」「あとからでもGET /pins」共通
  useEffect(() => {
    fetchPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [_tripId]);

  // 地図でPOST を呼ぶ関数を追加2/17さいとみ
  async function createPinByMapClick(tripId: string, lat: number, lng: number) {
    // 🔒 tripId ガード 2/17ayaka追記
    if (!tripId || tripId === "undefined") {
      throw new Error("Invalid tripId");
    }

    const supabase = getSupabaseClient();
    if (!supabase) throw new Error("Supabase client not initialized");

    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;

    const token = data.session?.access_token;
    if (!token) throw new Error("No access_token (ログインしてない)");

    // 2/17ayaka追記（API_BASE env をやめる）
    const res = await fetch(`/api/trips/${tripId}/pins`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        one_liner: "Pinned",
        location_name: null,
        lat,
        lng,
        photo_url: null,
      }),
    });

    const text = await res.text();
    if (!res.ok) {
      // 2/17ayaka追記
      console.error("POST pins failed:", res.status, text);
      throw new Error(`HTTP ${res.status}: ${text}`);
    }
    return JSON.parse(text);
  }

  //-------------------------//
  //         モーダル
  //-------------------------//

  //----- URLクエリ系 -----//
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const modalPinId = searchParams.get("pinId");

  const openModal = (pinId: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("pinId", pinId);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const closeModal = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("pinId");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  //--- モーダル編集用(modalIndex / activePin / editLocation / editOneLiner) ---//
  // ===== モーダル表示中のpin（URL pinIdから導出） =====
  const modalIndex = useMemo(() => {
    if (!modalPinId) return null;
    const idx = pins.findIndex((p) => p.id === modalPinId);
    return idx >= 0 ? idx : null;
  }, [modalPinId, pins]);

  const activePin = useMemo(() => {
    if (modalIndex == null) return null;
    return pins[modalIndex] ?? null;
  }, [modalIndex, pins]);

  // ===== 編集フォームは「pinIdごとの下書き」を持つ（コピー用useEffect不要） =====
  type Draft = { location_name?: string; one_liner?: string };
  const [draftByPinId, setDraftByPinId] = useState<Record<string, Draft>>({});

  const editLocation =
    (modalPinId && draftByPinId[modalPinId]?.location_name) ??
    activePin?.location_name ??
    "";

  const editOneLiner =
    (modalPinId && draftByPinId[modalPinId]?.one_liner) ??
    activePin?.one_liner ??
    "";

  const setDraft = (patch: Draft) => {
    if (!modalPinId) return;
    setDraftByPinId((prev) => ({
      ...prev,
      [modalPinId]: { ...prev[modalPinId], ...patch },
    }));
  };

  //-----------------------//
  //     「入れ替え」関数（move詳細はpins.tsx）
  //-----------------------//
  const swapInModal = async (dir: "prev" | "next") => {
    if (!modalPinId) return;
    if (!_tripId || _tripId === "undefined") return;
    if (moving) return;

    // 現在位置（スクロール用）
    const from = pins.findIndex((p) => p.id === modalPinId);
    if (from < 0) return;

    const to = dir === "prev" ? from - 1 : from + 1;
    if (to < 0 || to >= pins.length) return;

    setMoving(true);
    try {
      // move APIを叩く
      await movePin({
        tripId: _tripId,
        pinId: modalPinId,
        direction: dir === "prev" ? "left" : "right",
      });

      console.log("moved", dir, modalPinId);

      const rows = await fetchPins();
      showToast("順番を変更しました");

      // 返り値に合わせて pins を更新
      // パターンA: move APIが「配列」を返す場合
      // setPins(r);

      // パターンB: move APIが { pins: [...] } を返す場合（こっちが多い）
      // setPins(r.pins);

      // URLはそのまま（pinId固定）
      const params = new URLSearchParams(searchParams.toString());
      params.set("pinId", modalPinId);
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });

      // GET後の rows から “本当の位置” を探してスクロール
      const nextIndex = rows.findIndex((p) => p.id === modalPinId);
      if (nextIndex >= 0) {
        // カルーセルを寄せる
        requestAnimationFrame(() => {
          const el = carouselRef.current;
          if (!el) return;
          el.scrollTo({ left: el.clientWidth * nextIndex, behavior: "smooth" });
        });
      }
    } catch (e) {
      console.error(e);
      showToast("順番の変更に失敗しました");
    } finally {
      setMoving(false);
    }
  };

  //-----------------------//
  //      カルーセル
  //-----------------------//
  const handleScroll = () => {
    const el = carouselRef.current;
    if (!el) return;

    const scrollLeft = el.scrollLeft; // scrollLeft = 左端からどれだけスクロールしたか（px）
    const width = el.clientWidth; // clientWidth = 表示領域の幅（px）
    const index = Math.round(scrollLeft / width); // scrollLeft / width で「何画面ぶん移動したか」が出る
    // Math.round の意味:小数を四捨五入して、一番近いページ番号にする。

    setCurrentIndex(index);
  };

  // ===============================
  // ピンのPATCH(詳細はpins.tsx)
  // ===============================
  const handleSave = async (pinId: string) => {
    // ★モーダルで編集してる値を使う
    const patch: Record<string, unknown> = {};
    if (editOneLiner !== (activePin?.one_liner ?? ""))
      patch.one_liner = editOneLiner;
    if (editLocation !== (activePin?.location_name ?? ""))
      patch.location_name = editLocation;

    // 何も変えてないなら送らない（バックエンドが400返すため）
    if (Object.keys(patch).length === 0) {
      alert("変更がありません");
      return;
    }

    try {
      const updated = await patchPin(pinId, patch);

      // pins state 更新
      setPins((prev) =>
        prev.map((p) => (p.id === pinId ? { ...p, ...updated } : p)),
      );

      // 下書きクリア（任意）
      setDraftByPinId((prev) => {
        const next = { ...prev };
        delete next[pinId];
        return next;
      });

      // モーダル閉じる（任意）
      closeModal();
    } catch (e) {
      console.error(e);
      alert("更新失敗");
    }
  };

  // ===============================
  // 地図用に null を除外
  // ===============================
  type MapPin = {
    id: string;
    lat: number;
    lng: number;
  };

  const mapPins: MapPin[] = pins
    .filter(
      (p): p is Pin & { lat: number; lng: number } =>
        p.lat != null && p.lng != null,
    )
    .map((p) => ({
      id: p.id,
      lat: p.lat,
      lng: p.lng,
    }));

  return (
    <main className="mx-auto min-h-dvh max-w-[680px] px-4 pb-10 lg:px-6 flex flex-col">
      {/* hidden なので UI に影響なし */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handlePhotoFiles}
      />
      {/* Header */}
      <header className="py-4 space-y-1">
        <TripTitleInlineEditor
          tripId={_tripId}
          title={trip?.title ?? null}
          onSaved={(nextTitle) =>
            setTrip((t) => (t ? { ...t, title: nextTitle } : t))
          }
          showToast={showToast}
        />
      </header>

      {/* Map */}
      <MapPanel
        pins={mapPins}
        onMapClick={async ({ lat, lng }) => {
          try {
            const created = await createPinByMapClick(_tripId, lat, lng);
            setPins((prev) => [...prev, created]);
          } catch (e) {
            console.error(e);
            alert("ピン保存に失敗しました");
          }
        }}
      />
      {/* 下記を上記に差し替えで地図表示2/16さいとみ */}
      {/* Map strip (placeholder) */}
      {/* <section className=" rounded-sm border border-zinc-200 bg-zinc-50">
        <div className="aspect-[16/6] w-full rounded-xl flex items-center justify-center text-[12px] text-zinc-400">
          MAP（placeholder）
        </div>
      </section> */}

      {/* Upload CTA */}
      <div className="mt-4">
        <Button
          type="button"
          variant="ghost"
          onClick={openPhotoPicker}
          className="
    w-full
    rounded-2xl border border-zinc-200 bg-white
    px-4 py-4
    hover:bg-zinc-50
  "
        >
          {/* 中身を“ひとつの塊”にする */}
          <div className="mx-auto flex flex-col items-start">
            {/* 上段：＋ と タイトル */}
            <div className="flex items-center gap-3">
              <Plus className="h-4 w-4 shrink-0 text-zinc-500" />
              <span className="text-[14px] font-medium leading-5 text-zinc-800">
                写真を追加
              </span>
            </div>

            {/* 下段：説明（左揃え） */}
            <p className="mt-1 text-[11px] leading-4 text-zinc-400">
              まとめて追加できます
            </p>
          </div>
        </Button>
      </div>

      {/*----- Pins list -----*/}
      <section className="mt-8">
        {/* 見出しもカード幅に揃える */}
        <div className="px-4">
          <div className="mx-auto w-full max-w-[620px]">
            <h2 className="text-[13px] font-medium text-zinc-800">ピン一覧</h2>
          </div>
        </div>

        {pins.length === 0 ? (
          <div className="mt-3 px-4">
            <div
              className="
      mx-auto w-full max-w-[620px]
      rounded-2xl border border-zinc-200 bg-white
      p-5
      min-h-[220px]
      flex flex-col justify-center
    "
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 h-8 w-8 rounded-xl bg-zinc-100 flex items-center justify-center">
                  <Plus className="h-4 w-4 text-zinc-400" />
                </div>

                <div className="flex-1">
                  <div className="text-[14px] font-semibold leading-6 text-zinc-900">
                    まだピンがありません
                  </div>
                  <p className="mt-1 text-[13px] leading-5 text-zinc-600">
                    写真を追加すると、自動でピンが作られます
                  </p>

                  <p className="mt-3 text-[12px] leading-5 text-zinc-500">
                    GPSがない写真は現在地にピンを置きます
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3 relative">
            {/* fade（カルーセルの両端フェード） */}
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-10 bg-gradient-to-r from-zinc-50 to-transparent" />
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-10 bg-gradient-to-l from-zinc-50 to-transparent" />

            <div
              ref={carouselRef}
              onScroll={handleScroll}
              className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [-webkit-overflow-scrolling:touch]"
            >
              {pins.map((pin) => (
                <div
                  key={pin.id}
                  className="w-full shrink-0 snap-center px-4 pb-2"
                >
                  <button
                    type="button"
                    onClick={() => openModal(String(pin.id))}
                    className="mx-auto block w-full max-w-[620px] rounded-2xl border border-zinc-200 bg-white p-3 text-left hover:border-zinc-300"
                  >
                    <div className="mb-2 text-[12px] text-zinc-500">
                      Day1 昼
                    </div>

                    <div className="flex h-[200px] items-center justify-center rounded-sm bg-zinc-100 text-[12px] text-zinc-400">
                      PHOTO #{pin.id}
                    </div>

                    <div className="mt-3">
                      <div className="text-[13px] font-medium text-zinc-900">
                        場所名
                      </div>
                      <div className="mt-1 text-[13px] text-zinc-600">
                        ひとこと…
                      </div>
                    </div>
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-2 text-center text-[12px] text-zinc-400">
              {currentIndex + 1} / {pins.length}
            </div>
          </div>
        )}
      </section>
      {/* ----- 旅を終える -----*/}
      <div className="mt-auto pt-10">
        <div
          className={`border-t border-zinc-200 pt-6 text-center ${pins.length === 0 ? "mt-28" : "mt-16"}`}
        >
          <div className="text-[12px] text-zinc-500">
            この旅をここで区切りますか？
          </div>

          <Button
            variant="ghost"
            className="mt-2 font-medium text-zinc-600 hover:text-zinc-700 hover:underline"
            onClick={() => setArchiveOpen(true)}
          >
            旅を終える
          </Button>
        </div>
      </div>
      <ArchiveTripModal
        open={archiveOpen}
        disabled={archiving}
        onClose={() => setArchiveOpen(false)}
        onConfirm={runArchive}
      />
      <PhotoImportOverlay
        open={photoOverlayOpen}
        stage={photoStage}
        progress={photoProgress}
        result={photoResult}
        onClose={closePhotoOverlay}
        onReopenPicker={openPhotoPicker}
      />
      <Toast
        message={toastMessage}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
      {/*------- モーダルここから -------*/}
      {modalPinId && (
        <div className="fixed inset-0 z-50 ">
          {/* overlay */}
          <button
            type="button"
            className="absolute inset-0 bg-black/20"
            onClick={closeModal}
            aria-label="close"
          />

          {/* modal */}
          <div className="absolute left-1/2 top-1/2 w-[92%] max-w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-4 shadow-lg max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between">
              <div>
                <div>
                  {/* <div className="text-[16px] font-medium text-zinc-900">
                    {activePin?.location_name?.trim()
                      ? activePin.location_name
                      : "出来事"}
                  </div> */}
                  <div className="text-[14px] py-2 font-semibold text-zinc-700">
                    ピンの編集
                  </div>
                </div>
              </div>

              <CloseButton onClick={closeModal} label="close modal" />
            </div>

            {/*----- モーダルの中身 -----*/}
            {/* space-y-4 → 子要素どうしを縦に4px（Tailwind基準で1rem）ずつ間隔を空ける */}
            <div className=" space-y-2">
              {/* day/time（いまは仮） */}
              <div className="text-[12px] text-zinc-500">Day1　昼</div>

              {/* photo */}
              <div className="overflow-hidden rounded-sm bg-zinc-100">
                <div className="relative aspect-[16/9] w-full">
                  {activePin?.photo_url ? (
                    <Image
                      src={activePin.photo_url}
                      alt=""
                      fill
                      sizes="(max-width: 520px) 92vw, 520px"
                      className="object-cover"
                      priority={modalPinId != null}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-zinc-50">
                      <div className="text-[11px] tracking-wide text-zinc-300">
                        no photo
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 場所名 */}
              <div>
                <label className="block text-[12px] text-zinc-500">
                  場所名
                </label>
                <input
                  value={editLocation}
                  onChange={(e) => setDraft({ location_name: e.target.value })}
                  type="text"
                  placeholder="この場所をどう呼びますか？"
                  className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300"
                />
              </div>

              {/* ひとこと */}
              <div>
                <label className="block text-[12px] text-zinc-500">
                  ひとこと
                </label>
                <textarea
                  value={editOneLiner}
                  onChange={(e) => setDraft({ one_liner: e.target.value })}
                  placeholder="未来の自分へのメモ"
                  rows={3}
                  className="mt-1 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300"
                />
              </div>

              {/* actions */}
              <div className="pt-1 space-y-3">
                <button
                  type="button"
                  className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13px] text-zinc-700 hover:bg-zinc-50"
                  onClick={() => alert("位置を編集（未実装）")}
                >
                  位置を編集
                </button>

                {/* 順番を変更（入れ替え） */}
                <div className="pt-2">
                  <div className="grid grid-cols-3 items-center gap-2">
                    <button
                      type="button"
                      className="flex items-center justify-center rounded-xl px-3 py-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
                      onClick={() => swapInModal("prev")}
                      disabled={moving || modalIndex == null || modalIndex <= 0}
                      aria-label="前と入れ替え"
                    >
                      <ChevronLeft size={18} strokeWidth={2} />
                    </button>

                    <div className="text-center text-[11px] text-zinc-400">
                      {modalIndex != null
                        ? `${modalIndex + 1} / ${pins.length}`
                        : "- / -"}
                    </div>

                    <button
                      type="button"
                      className="flex items-center justify-center rounded-xl px-3 py-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
                      onClick={() => swapInModal("next")}
                      disabled={
                        moving ||
                        modalIndex == null ||
                        modalIndex >= pins.length - 1
                      }
                      aria-label="次と入れ替え"
                    >
                      <ChevronRight size={18} strokeWidth={2} />
                    </button>
                  </div>

                  <div className="text-center text-[11px] text-zinc-500">
                    順番を入れ替え
                  </div>
                </div>
              </div>

              {/* save */}
              <div className="pt-2">
                <button
                  type="button"
                  className="w-full rounded-xl bg-zinc-900 px-3 py-2 text-[13px] font-medium text-white hover:bg-zinc-800"
                  onClick={() => {
                    if (!modalPinId) return;
                    handleSave(modalPinId);
                  }}
                  // 上記に返させて2/17さいとみ
                  // onClick={() => {
                  //   // TODO: API 保存に差し替え
                  //   alert("保存（未実装）");
                  //   // 保存したら閉じるのが自然
                  //   // closeModal();
                  // }}
                >
                  保存
                </button>

                <p className="mt-2 text-center text-[11px] text-zinc-400">
                  ここでの編集は、文章生成の素材になります
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
