// frontend/components/photo/PhotoBottomSheet.tsx
// PhotoBottomSheet
// ↓
// startImport([file], oneLiner)
// ↓
// importPhotosToPins(tripId, uploaded, oneLiner)
// ↓
// JSONに one_liner を含めて送信
// ↓
// backend が pins.one_liner に保存

"use client";

import Button from "@/components/ui/button";
import CloseButton from "@/components/ui/CloseButton";
import { ImagePlus } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (
    file: File,
    oneLiner: string,
    position: { lat: number; lng: number } | null,
  ) => Promise<void>;
};

export default function PhotoBottomSheet({ open, onClose, onSubmit }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [oneLiner, setOneLiner] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  //--- ボトムシート初期化 ---//
  const resetForm = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setOneLiner("");
    setSaving(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };
  //--------------

  if (!open) return null;

  //--- 現在地を取得する関数 ---//
  const getCurrentPosition = (): Promise<{
    lat: number;
    lng: number;
  } | null> => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        () => resolve(null),
        { enableHighAccuracy: true },
      );
    });
  };

  const handlePick = () => {
    inputRef.current?.click();
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    // メモリリーク防止(選び直し時に古いURLを破棄)
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }

    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  // saving解除(失敗時に永遠に“取り込み中…”になるのを防ぐ)
  const handleSubmit = async () => {
    if (!file) return;

    try {
      setSaving(true);
      const position = await getCurrentPosition();
      await onSubmit(file, oneLiner, position);
      handleClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      {/* 背景 */}
      <button
        type="button"
        aria-label="close overlay"
        className="absolute inset-0 bg-black/20"
        onClick={handleClose}
      />

      {/* シート */}
      <div className="relative w-full rounded-t-2xl bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium">写真を取り込む</h2>
          <CloseButton onClick={handleClose} label="close modal" />
        </div>

        <div className="mt-4 space-y-4">
          {/* 写真選択 */}
          {!file ? (
            <div
              onClick={handlePick}
              className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed p-6 text-sm text-zinc-600"
            >
              <div className="flex items-center gap-2">
                <ImagePlus className="h-4 w-4" />
                写真を選ぶ（1枚）
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <Image
                src={previewUrl ?? ""}
                alt="preview"
                width={1200}
                height={800}
                unoptimized
                className="w-full rounded-xl object-cover"
              />
              <button
                type="button"
                onClick={handlePick}
                className="text-xs text-zinc-500 underline"
              >
                選び直す
              </button>
            </div>
          )}

          {/* 一言 */}
          <input
            type="text"
            placeholder="未来の自分へのメモ（任意）"
            value={oneLiner}
            onChange={(e) => setOneLiner(e.target.value)}
            disabled={!file}
            className="w-full rounded-lg border px-3 py-2 text-sm disabled:bg-zinc-50"
          />

          <Button
            type="button"
            onClick={handleSubmit}
            disabled={!file || saving}
            className="w-full"
          >
            {saving ? "取り込み中…" : "取り込む"}
          </Button>
        </div>

        {/* hidden input */}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
}
