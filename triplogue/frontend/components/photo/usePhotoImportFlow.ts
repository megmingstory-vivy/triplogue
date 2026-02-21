// components/photo/usePhotoImportFlow.ts

//----- 写真取り込みフロー ----------
// 選択後に Overlay open → 進捗 → 結果
// components/photo/usePhotoImportFlow.ts
"use client";

import { importPhotosToPins } from "@/lib/api/photos";
import {
  uploadPhotosToStorage,
  type UploadedPhoto,
} from "@/lib/photo/uploadToStorage";
import { useRef, useState } from "react";

export type ImportResult = {
  added: number;
  noGeo: number;
  failed: number;
};

type Options = {
  allowMulti?: boolean; // 編集ページだけ true にする
};

export function usePhotoImportFlow(
  tripId: string | null,
  onImported?: () => void,
  options?: Options,
) {
  const allowMulti = options?.allowMulti ?? false;

  const inputRef = useRef<HTMLInputElement | null>(null);

  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<"progress" | "result">("progress");
  const [uploaded, setUploaded] = useState<UploadedPhoto[]>([]);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);

  const reset = () => {
    setStage("progress");
    setProgress(0);
    setResult(null);
    setUploaded([]);
  };

  const openPicker = () => {
    inputRef.current?.click();
  };

  const close = () => {
    setOpen(false);
    reset();
  };

  const startImport = async (
    files: File[],
    oneLiner?: string,
    fallbackLat?: number,
    fallbackLng?: number,
  ) => {
    if (!files || files.length === 0) return;

    // ✅ 記録ページは1枚、編集ページは複数
    if (!allowMulti && files.length !== 1) return;

    if (!tripId) return;

    setOpen(true);
    reset();

    try {
      const { uploaded, failed } = await uploadPhotosToStorage({
        tripId,
        files,
        onProgress: (p) => setProgress(p),
      });

      setUploaded(uploaded);
      setProgress(95);

      const r = await importPhotosToPins(
        tripId,
        uploaded,
        oneLiner,
        fallbackLat,
        fallbackLng,
      );

      onImported?.();

      setProgress(100);
      setResult({
        added: r.success_count,
        noGeo: 0,
        failed: r.failed_count + failed,
      });

      setStage("result");
    } catch (err) {
      console.error(err);
      setProgress(100);
      setResult({ added: 0, noGeo: 0, failed: files.length });
      setStage("result");
    }
  };

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    e.target.value = "";

    await startImport(files);
  };

  return {
    inputRef,
    open,
    stage,
    uploaded,
    progress,
    result,
    openPicker,
    close,
    handleFiles,
    startImport,
  };
}
