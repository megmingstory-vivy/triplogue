"use client";

import { useEffect, useState } from "react";
import { X, MapPin } from "lucide-react";
import Button from "@/components/ui/button";

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved?: (message?: string) => void; // トースト用（任意）
};

type Status = "loading" | "ready" | "saving";

export default function PinBottomSheet({ open, onClose, onSaved }: Props) {
  const [status, setStatus] = useState<Status>("loading");
  const [placeName, setPlaceName] = useState<string>("");
  const [memo, setMemo] = useState("");

  // openになったら「取得中→ready」を擬似再現
  useEffect(() => {
    if (!open) return;

    setStatus("loading");
    setPlaceName("");
    setMemo("");

    const t = setTimeout(() => {
      setPlaceName("東京・浅草（仮）");
      setStatus("ready");
    }, 700);

    return () => clearTimeout(t);
  }, [open]);

  const canSave = status === "ready";

  const handleSave = async () => {
    if (status !== "ready") return;
    setStatus("saving");

    // ここはあとでAPIに差し替え
    await new Promise((r) => setTimeout(r, 500));

    onSaved?.("ピンを追加しました");
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      {/* 背景 */}
      <button
        type="button"
        aria-label="close overlay"
        className="absolute inset-0 bg-black/20"
        onClick={onClose}
      />

      {/* シート */}
      <div className="relative w-full rounded-t-2xl bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium">現在地にピン</h2>
          <button type="button" onClick={onClose} aria-label="close">
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {status === "loading" ? (
            <div className="rounded-xl border bg-zinc-50 p-4">
              <div className="text-sm text-zinc-700">
                現在地を取得しています…
              </div>
              <div className="mt-2 h-2 w-28 animate-pulse rounded bg-zinc-200" />
            </div>
          ) : (
            <div className="rounded-xl border bg-zinc-50 p-4">
              <div className="flex items-center gap-2 text-sm text-zinc-800">
                <MapPin className="h-4 w-4 text-zinc-600" />
                <span className="font-medium">{placeName}</span>
              </div>
              <div className="mt-1 text-[12px] text-zinc-500">
                位置はあとで編集できます
              </div>
            </div>
          )}

          <input
            type="text"
            placeholder="未来の自分へのメモ（任意）"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            disabled={status !== "ready"}
            className="w-full rounded-lg border px-3 py-2 text-sm disabled:bg-zinc-50"
          />

          <Button
            type="button"
            onClick={handleSave}
            disabled={status !== "ready"}
            // className="rounded-lg"
            // Buttonがrounded-fullなので上書き
          >
            {status === "saving" ? "保存中…" : "保存する"}
          </Button>
        </div>
      </div>
    </div>
  );
}
