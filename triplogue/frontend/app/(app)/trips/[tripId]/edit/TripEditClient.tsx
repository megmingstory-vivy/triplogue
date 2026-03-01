// TripEditClient.tsx（クライアントコンポーネント）
//--- 役割：編集UI全部 ---//
// ・カルーセル snap
// ・mapPreviewPinId / activePinId
// ・URLクエリでモーダル開閉
// ・写真アップロード進捗
// ・トースト

"use client";

import {
  createPinByMapClick,
  getPins,
  movePin,
  patchPin,
  type Pin,
} from "@/lib/api/pins";
import { archiveTrip } from "@/lib/api/trips";
import { getSupabaseClient } from "@/lib/supabase/client";
import { ChevronRight, Plus } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import PhotoImportOverlay from "@/components/photo/PhotoImportOverlay";
import { usePhotoImportFlow } from "@/components/photo/usePhotoImportFlow";
import BackButton from "@/components/ui/BackButton";
import Button from "@/components/ui/button";
import Toast from "@/components/ui/Toast";

import { deletePin } from "@/lib/api/pins";
import ArchiveTripModal from "./_components/ArchiveTripModal";
import MapPanel from "./_components/MapPanel";
import PinEditModal from "./_components/PinEditModal";
import PinsEmptyState from "./_components/PinsEmptyState";
import { formatPinLabelForCard } from "./_components/pinTimeLabel";
import TripTitleInlineEditor from "./_components/TripTitleInlineEditor";
import { useModalQueryParam } from "./_components/useModalQueryParam";

function isHttpUrl(s: string) {
  return /^https?:\/\//i.test(s);
}

type PinWithW1200 = Pin & { photo_key_w1200?: string | null };

function hasPhotoKeyW1200(p: Pin): p is PinWithW1200 {
  return (
    typeof (p as { photo_key_w1200?: unknown }).photo_key_w1200 === "string" ||
    (p as { photo_key_w1200?: unknown }).photo_key_w1200 === null
  );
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

export default function TripEditClient({
  tripId: _tripId,
}: {
  tripId: string;
}) {
  // -----------------------
  // hooks / refs / state
  // -----------------------
  const router = useRouter(); // runArchive用

  const carouselRef = useRef<HTMLDivElement>(null); // カルーセルのDOM（横スクロールするdiv）に直接アクセスするための“取っ手”
  const [currentIndex, setCurrentIndex] = useState(0); // 「いま何枚目を見てるか」を state で持つ
  const [pins, setPins] = useState<Pin[]>([]); // ダミーデータ削除して初期値を [] にする

  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [moving, setMoving] = useState(false);

  //-----------------------
  // 　　　Trip state
  //-----------------------
  type Trip = {
    id: string;
    title: string | null;
    status: "active" | "archived";
  };
  const [trip, setTrip] = useState<Trip | null>(null);

  //-----------------------
  // toast
  //-----------------------
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (message: string) => {
    setToastMessage(message);
    setToastVisible(true);
  };

  // =========
  // ピン地図移動
  // =========
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);

  //-----------------------
  // pins fetch
  //-----------------------
  const fetchPins = async (): Promise<Pin[]> => {
    if (!_tripId || _tripId === "undefined") return [];
    const rows = await getPins(_tripId);
    setPins(rows);
    return rows;
  };

  //-----------------------
  // Trip fetch（Trip取得）
  //-----------------------
  useEffect(() => {
    const fetchTrip = async () => {
      const supabase = getSupabaseClient();
      if (!supabase) return;

      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) return;

      const res = await fetch(`/api/trips/${_tripId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;

      const json = await res.json();
      setTrip(json.trip);
    };

    fetchTrip();
  }, [_tripId]);

  //-----------------------
  // pins fetch（初回 & tripId変更時）
  //-----------------------
  useEffect(() => {
    fetchPins();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [_tripId]);

  //-----------------------
  // photo import
  //-----------------------
  const {
    inputRef: photoInputRef,
    open: photoOverlayOpen,
    stage: photoStage,
    progress: photoProgress,
    result: photoResult,
    openPicker: openPhotoPicker,
    close: closePhotoOverlay,
    handleFiles: handlePhotoFiles,
  } = usePhotoImportFlow(_tripId, fetchPins, { allowMulti: true });

  //-----------------------
  // modal query (pinId)
  //-----------------------
  // モーダル編集用
  // モーダル表示中のpin（URL pinIdから導出）
  const {
    value: modalPinId,
    open: openModal,
    close: closeModal,
  } = useModalQueryParam({ key: "pinId" });

  const modalIndex = useMemo(() => {
    if (!modalPinId) return null;
    const idx = pins.findIndex((p) => p.id === modalPinId);
    return idx >= 0 ? idx : null;
  }, [modalPinId, pins]);

  const activePin = useMemo(() => {
    if (modalIndex == null) return null;
    return pins[modalIndex] ?? null;
  }, [modalIndex, pins]);

  //-----------------------
  // draft (per pinId)
  //-----------------------
  // 編集フォームは「pinIdごとの下書き」を持つ
  type Draft = { location_name?: string; one_liner?: string };
  const [draftByPinId, setDraftByPinId] = useState<Record<string, Draft>>({});

  const setDraft = (patch: Draft) => {
    if (!modalPinId) return;
    setDraftByPinId((prev) => ({
      ...prev,
      [modalPinId]: { ...prev[modalPinId], ...patch },
    }));
  };

  const editLocation =
    (modalPinId && draftByPinId[modalPinId]?.location_name) ??
    activePin?.location_name ??
    "";

  const editOneLiner =
    (modalPinId && draftByPinId[modalPinId]?.one_liner) ??
    activePin?.one_liner ??
    "";

  // モーダル用関数
  const handleChangeLocation = (v: string) => setDraft({ location_name: v });
  const handleChangeOneLiner = (v: string) => setDraft({ one_liner: v });

  //-----------------------
  // actions
  //-----------------------
  // 旅終了後トースト
  const runArchive = async () => {
    if (archiving) return;
    setArchiving(true);
    try {
      await archiveTrip(_tripId);
      router.push("/trips?archived=1", { scroll: false });
    } finally {
      setArchiving(false);
    }
  };

  // 前の画面へ戻る導線
  const handleBack = () => {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push("/trips");
    }
  };

  //---------------------------------//
  // 「入れ替え」関数（move詳細はpins.tsx）
  //---------------------------------//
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

      // GET後の rows から “本当の位置” を探してスクロール
      const nextIndex = rows.findIndex((p) => p.id === modalPinId);
      if (nextIndex >= 0) {
        requestAnimationFrame(() => {
          const el = carouselRef.current;
          if (!el) return;
          el.scrollTo({ left: el.clientWidth * nextIndex, behavior: "smooth" });

          // ✅ スクロール指示の直後に出す
          showToast("順番を変更しました");
        });
      } else {
        showToast("順番を変更しました");
      }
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
  // ピンのoccurred_at即PATCH（反映ボタン用）
  // ===============================
  const applyOccurredAt = async (pinId: string, nextISO: string) => {
    try {
      const updated = await patchPin(pinId, { occurred_at: nextISO });

      // pins state 更新
      setPins((prev) =>
        prev.map((p) =>
          String(p.id) === String(pinId) ? { ...p, ...updated } : p,
        ),
      );

      showToast("日時を更新しました");
    } catch (e) {
      console.error(e);
      showToast("日時の更新に失敗しました");
    }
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
        prev.map((p) =>
          String(p.id) === String(pinId) ? { ...p, ...updated } : p,
        ),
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
  // ピンの削除 ★ 詳細はpins.pyへ
  // ===============================
  const handleDeletePin = async (pinId: string) => {
    closeModal(); // 先に閉じる（任意だけどおすすめ）
    try {
      await deletePin(pinId);
      // B案: DBが真実なので取り直す（不採用のA: filterで消す → 速い、体感よい)
      await fetchPins();
      showToast("ピンを削除しました");
    } catch (e) {
      console.error(e);
      showToast("ピンの削除に失敗しました");
      // 失敗時は必要ならモーダルを再オープンしてもいい（今回は省略）
    }
  };

  // ===============================
  // 地図用に null を除外（ラベル用に location/one_liner も渡す）
  // ===============================
  type MapPin = {
    id: string;
    lat: number;
    lng: number;
    location_name?: string | null;
    one_liner?: string | null;
  };

  const mapPins: MapPin[] = pins
    .filter(
      (p): p is Pin & { lat: number; lng: number } =>
        p.lat != null && p.lng != null,
    )
    .map((p) => ({
      id: String(p.id),
      lat: p.lat,
      lng: p.lng,
      location_name: p.location_name ?? null,
      one_liner: p.one_liner ?? null,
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
      {/*----- Header -----*/}
      <header className="py-3">
        <div className="flex items-center gap-2">
          <BackButton
            onClick={handleBack}
            aria-label="前の画面に戻る"
            // size={20}
            // className="-ml-2 h-9 w-9"
          />

          <div className="min-w-0 flex-1">
            <TripTitleInlineEditor
              tripId={_tripId}
              title={trip?.title ?? null}
              onSaved={(nextTitle) =>
                setTrip((t) => (t ? { ...t, title: nextTitle } : t))
              }
              showToast={showToast}
            />
          </div>
        </div>
      </header>

      {/*----- Map panel -----*/}
      <MapPanel
        pins={mapPins}
        // 選択ピンの色とコメント
        selectedPinId={selectedPinId}
        // 選択ピンをクリック → 写真つきモーダルを開く
        onPinClick={(pinId) => {
          // MapPanel は「選択解除」で null を渡す可能性がある
          if (!pinId) {
            setSelectedPinId(null);
            return;
          }
          // ① 地図ラベル・中心移動用に「選択」を更新
          setSelectedPinId(pinId);

          // ② PinEditModal を開く（既存のURLクエリ連動をそのまま使う）やっぱり開かなくていい
          // openModal(String(pinId));

          // ③ 任意：カルーセルをそのピンまでスクロール（わかりやすい）
          const idx = pins.findIndex((p) => String(p.id) === String(pinId));
          if (idx >= 0) {
            requestAnimationFrame(() => {
              const el = carouselRef.current;
              if (!el) return;
              el.scrollTo({ left: el.clientWidth * idx, behavior: "smooth" });
            });
            setCurrentIndex(idx);
          }
        }}
        // 地図クリック → 新規作成（そのまま）
        onMapClick={async ({ lat, lng }) => {
          try {
            const created = await createPinByMapClick({
              tripId: _tripId,
              lat,
              lng,
            });

            setPins((prev) => [...prev, created]);

            // ★追加：作ったピンを中心にしたいなら（任意）
            if (created?.id) setSelectedPinId(created.id);
          } catch (e) {
            console.error(e);
            alert("ピン保存に失敗しました");
          }
        }}
        // マーカードラッグ → 位置更新（追加）
        onPinDragEnd={async (pinId, { lat, lng }) => {
          try {
            await patchPin(pinId, { lat, lng });

            setPins((prev) =>
              prev.map((p) => (p.id === pinId ? { ...p, lat, lng } : p)),
            );

            // ★今動かしたピンを選択扱いに
            setSelectedPinId(pinId);

            // ★カルーセルをそのピンまでスクロール
            const idx = pins.findIndex((p) => String(p.id) === String(pinId));
            if (idx >= 0) {
              requestAnimationFrame(() => {
                const el = carouselRef.current;
                if (!el) return;
                el.scrollTo({ left: el.clientWidth * idx, behavior: "smooth" });
              });
              setCurrentIndex(idx);
            }
          } catch (e) {
            console.error(e);
            alert("位置の更新に失敗しました");
          }
        }}
      />

      {/*----- Upload CTA -----*/}
      <div className="mt-4">
        <div
          className={[
            " flex flex-col items-center transition-opacity",
            pins.length === 0 ? "opacity-0 pointer-events-none" : "opacity-100",
          ].join(" ")}
          aria-hidden={pins.length === 0}
        >
          <Button
            type="button"
            onClick={openPhotoPicker}
            className="w-full rounded-xl"
          >
            <span className="inline-flex items-center gap-2">
              <Plus className="h-4 w-4" />
              写真を追加
            </span>
          </Button>
        </div>
      </div>

      {/*----- Pins list -----*/}
      <section className="mt-8">
        <div className="px-4">
          <div className="mx-auto w-full max-w-[620px] flex items-end justify-between">
            <h2 className="text-[13px] font-medium text-zinc-900 tracking-tight">
              ピン一覧
            </h2>

            {pins.length > 0 && (
              <span className="text-[12px] text-zinc-400">
                {currentIndex + 1} / {pins.length}
              </span>
            )}
          </div>
        </div>

        {pins.length === 0 ? (
          <PinsEmptyState onAddPhotos={openPhotoPicker} />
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
              {pins.map((pin) => {
                const w1200 = hasPhotoKeyW1200(pin)
                  ? pin.photo_key_w1200
                  : undefined;

                return (
                  <div
                    key={pin.id}
                    className="w-full shrink-0 snap-center px-4 pb-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPinId(String(pin.id));
                        openModal(String(pin.id));
                      }}
                      className={[
                        "mx-auto block w-full max-w-[620px] text-left",
                        "overflow-hidden rounded-xl border border-zinc-200 bg-white",
                        "shadow-[0_10px_28px_rgba(0,0,0,0.06)]",
                        "hover:border-zinc-300",
                      ].join(" ")}
                    >
                      {/* meta */}
                      <div className="px-4 pt-4">
                        <div className="min-h-[10px]">
                          {" "}
                          {/* 12px ×2行 + 行間ぶん。 */}
                          <div className="text-[12px] leading-3 text-zinc-400">
                            {formatPinLabelForCard(pin) ?? "\u00A0"}
                          </div>
                        </div>
                      </div>

                      {/* photo  */}
                      <div className="mt-3 w-full">
                        <div className="relative w-full aspect-[16/9] bg-zinc-100">
                          {w1200 || pin.photo_url ? (
                            <Image
                              src={toPhotosPublicUrlIfKey(
                                w1200 ?? pin.photo_url ?? "",
                              )}
                              alt=""
                              fill
                              className="object-cover"
                              sizes="(max-width: 680px) 100vw, 620px"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-[12px] text-zinc-400">
                              No Photo
                            </div>
                          )}
                        </div>
                      </div>

                      {/* content */}
                      <div className="px-4 pb-4 pt-4">
                        {(() => {
                          const locationText = pin.location_name?.trim();
                          const oneLinerText = pin.one_liner?.trim();

                          return (
                            <>
                              <div className="text-[14px] font-semibold text-zinc-900">
                                {locationText ? (
                                  locationText
                                ) : (
                                  <span className="font-medium text-zinc-400">
                                    場所を追加
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 text-[13px] text-zinc-600">
                                {oneLinerText ? (
                                  oneLinerText
                                ) : (
                                  <span className="text-zinc-400">
                                    ひとことメモを追加
                                  </span>
                                )}
                              </div>

                              {/* 一覧と同じ“下段の行” */}
                              <div className="mt-4 flex items-center justify-between border-t border-zinc-100 pt-3">
                                <span className="text-[13px] text-zinc-500">
                                  編集する
                                </span>
                                <ChevronRight className="h-4 w-4 text-zinc-300" />
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/*----- 旅を終える -----*/}
      <div className="mt-auto">
        {trip && trip.status === "active" && (
          <div className="mt-16 border-t border-zinc-200 pt-6 text-center">
            <button
              onClick={() => setArchiveOpen(true)}
              className="mt-3 text-[14px] font-medium text-zinc-700 underline underline-offset-4 hover:text-zinc-900"
            >
              この旅を終える
            </button>
          </div>
        )}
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

      {/*----- Modal -----*/}
      <PinEditModal
        open={modalPinId != null}
        pinId={modalPinId}
        pin={activePin}
        index={modalIndex}
        total={pins.length}
        editLocation={editLocation}
        editOneLiner={editOneLiner}
        onChangeLocation={handleChangeLocation}
        onChangeOneLiner={handleChangeOneLiner}
        onApplyOccurredAt={(pinId, nextISO) => applyOccurredAt(pinId, nextISO)}
        moving={moving}
        canSwapPrev={modalIndex != null && modalIndex > 0}
        canSwapNext={modalIndex != null && modalIndex < pins.length - 1}
        onSwapPrev={() => swapInModal("prev")}
        onSwapNext={() => swapInModal("next")}
        onSave={() => {
          if (!modalPinId) return;
          handleSave(modalPinId);
        }}
        onClose={closeModal}
        onRequestDelete={async () => {
          if (!modalPinId) return;
          await handleDeletePin(modalPinId);
        }}
      />

      {/*--- トースト(最前面に出したいので1番下に置く) ---*/}
      <Toast
        message={toastMessage}
        visible={toastVisible}
        onClose={() => setToastVisible(false)}
      />
    </main>
  );
}
