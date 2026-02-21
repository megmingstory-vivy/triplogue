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
import { useRef, useState } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  onSubmit: (file: File, oneLiner: string) => Promise<void>;
};

export default function PhotoBottomSheet({ open, onClose, onSubmit }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [oneLiner, setOneLiner] = useState("");
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handlePick = () => {
    inputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
  };

  const handleSubmit = async () => {
    if (!file) return;

    setSaving(true);
    await onSubmit(file, oneLiner);
    setSaving(false);

    onClose();
  };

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
          <h2 className="text-base font-medium">写真を取り込む</h2>
          <CloseButton onClick={onClose} label="close modal" />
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
              <img
                src={previewUrl ?? ""}
                alt="preview"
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
