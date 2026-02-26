// app/(app)/trips/[tripId]/edit/_components/PinEditModal.tsx
// Pin編集モーダル UI担当

"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

import Button from "@/components/ui/button";
import CloseButton from "@/components/ui/CloseButton";
import type { Pin } from "@/lib/api/pins";
import ConfirmDeleteModal from "./ConfirmDeleteModal";
import PinActionMenu from "./PinActionMenu";
import PinTimeAccordion from "./PinTimeAccordion";
import { formatPinLabelForModal } from "./pinTimeLabel";

function isHttpUrl(s: string) {
  return /^https?:\/\//i.test(s);
}

//-- w-1200 ---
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
//---------------------//
//        Props        //
//---------------------//
type Props = {
  open: boolean;

  pin: Pin | null;
  pinId: string | null;

  index: number | null;
  total: number;

  editLocation: string;
  editOneLiner: string;
  onChangeLocation: (v: string) => void;
  onChangeOneLiner: (v: string) => void;
  onApplyOccurredAt: (pinId: string, nextISO: string) => void;

  moving: boolean;
  canSwapPrev: boolean;
  canSwapNext: boolean;
  onSwapPrev: () => void;
  onSwapNext: () => void;

  onSave: () => void;
  onClose: () => void;
  onRequestDelete: () => Promise<void>;
};
//----------------------//
//        state         //
//----------------------//

export default function PinEditModal({
  open,
  pin,
  pinId,
  index,
  total,
  editLocation,
  editOneLiner,
  onChangeLocation,
  onChangeOneLiner,
  onApplyOccurredAt,
  moving,
  canSwapPrev,
  canSwapNext,
  onSwapPrev,
  onSwapNext,
  onSave,
  onClose,
  onRequestDelete,
}: Props) {
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      {/* overlay */}
      <button
        type="button"
        className="absolute inset-0 bg-black/20"
        onClick={onClose}
        aria-label="close"
      />

      {/* modal */}
      <div className="absolute left-1/2 top-1/2 w-[92%] max-w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-4 shadow-lg max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="text-[14px] py-2 font-semibold text-zinc-700">
            ピンの編集
          </div>

          <div className="flex items-center gap-1">
            <PinActionMenu
              onEditLocation={() => alert("位置を編集（未実装）")}
              onDelete={() => setDeleteOpen(true)}
            />

            <ConfirmDeleteModal
              open={deleteOpen}
              disabled={deleting}
              onClose={() => setDeleteOpen(false)}
              onConfirm={async () => {
                setDeleting(true);
                try {
                  await onRequestDelete();
                  setDeleteOpen(false);
                } finally {
                  setDeleting(false);
                }
              }}
            />
            <CloseButton onClick={onClose} />
          </div>
        </div>

        <div className="space-y-2">
          {/* day/time */}
          <PinTimeAccordion
            label={formatPinLabelForModal(pin)}
            occurredAt={pin?.occurred_at ?? null}
            disabled={pinId == null}
            onApply={async (nextISO) => {
              if (!pinId) return;
              onApplyOccurredAt(pinId, nextISO);
            }}
          />

          {/* photo(w-1200優先) */}
          <div className="overflow-hidden rounded-sm bg-zinc-100">
            <div className="relative aspect-[16/9] w-full">
              {pin?.photo_key_w1200 || pin?.photo_url ? (
                <Image
                  src={toPhotosPublicUrlIfKey(
                    pin.photo_key_w1200 || pin.photo_url || "",
                  )}
                  alt=""
                  fill
                  sizes="(max-width: 520px) 92vw, 520px"
                  className="object-cover"
                  priority={open && pinId != null}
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
            <label className="block text-[12px] text-zinc-500">場所名</label>
            <input
              value={editLocation}
              onChange={(e) => onChangeLocation(e.target.value)}
              type="text"
              placeholder="この場所をどう呼びますか？"
              className="mt-1 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300"
            />
          </div>

          {/* ひとこと */}
          <div>
            <label className="block text-[12px] text-zinc-500">ひとこと</label>
            <textarea
              value={editOneLiner}
              onChange={(e) => onChangeOneLiner(e.target.value)}
              placeholder="未来の自分へのメモ"
              rows={3}
              className="mt-1 w-full resize-none rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300"
            />
          </div>

          {/* actions */}
          <div className="pt-1 space-y-3">
            {/* save */}
            <div className="pt-2">
              <Button
                type="button"
                className="w-full rounded-2xl"
                onClick={onSave}
                disabled={pinId == null}
              >
                保存
              </Button>

              <p className="mt-2 text-center text-[11px] text-zinc-400">
                ここでの編集は、文章生成の素材になります
              </p>
            </div>
            {/* 順番を変更（入れ替え） */}
            <div className="pt-2">
              <div className="grid grid-cols-3 items-center gap-2">
                <button
                  type="button"
                  className="flex items-center justify-center rounded-xl px-3 py-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
                  onClick={onSwapPrev}
                  disabled={moving || !canSwapPrev}
                  aria-label="前と入れ替え"
                >
                  <ChevronLeft size={18} strokeWidth={2} />
                </button>

                <div className="text-center text-[11px] text-zinc-400">
                  {index != null ? `${index + 1} / ${total}` : "- / -"}
                </div>

                <button
                  type="button"
                  className="flex items-center justify-center rounded-xl px-3 py-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-30"
                  onClick={onSwapNext}
                  disabled={moving || !canSwapNext}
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
        </div>
      </div>
    </div>
  );
}
