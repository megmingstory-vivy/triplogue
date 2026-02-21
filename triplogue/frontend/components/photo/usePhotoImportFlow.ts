// components/photo/usePhotoImportFlow.ts

//----- 写真取り込みフロー ----------
// 選択後に Overlay open → 進捗 → 結果

"use client";

import { importPhotosToPins } from "@/lib/api/photos";
import {
  uploadPhotosToStorage,
  type UploadedPhoto,
} from "@/lib/photo/uploadToStorage";
import { useRef, useState } from "react";

// ダミー
export type ImportResult = {
  added: number;
  noGeo: number;
  failed: number;
};

export function usePhotoImportFlow(tripId: string | null) {
  const inputRef = useRef<HTMLInputElement | null>(null); // 隠れている <input type="file" /> をプログラムからクリックするため

  const [open, setOpen] = useState(false); // Overlay を表示するかどうか
  const [stage, setStage] = useState<"progress" | "result">("progress"); // 進行中なのか、結果表示なのか
  const [uploaded, setUploaded] = useState<UploadedPhoto[]>([]);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);

  // 🧹 状態だけ掃除
  const reset = () => {
    setStage("progress");
    setProgress(0);
    setResult(null);
    setUploaded([]);
  };

  const openPicker = () => {
    inputRef.current?.click();
  };

  // 🧹 UIを閉じる＋掃除
  const close = () => {
    setOpen(false);
    reset(); // 閉じたら掃除
  };

  // ✅ 実処理: files + oneLiner で取り込みを開始する
  const startImport = async (files: File[], oneLiner?: string) => {
    if (!files || files.length === 0) return;

    // TOPは1枚にしたいので保険（multiは編集ページで別フローに）
    if (files.length !== 1) return;

    // 旅がないときは何もしない（本当はトーストで知らせても良い）
    if (!tripId) return;

    // ③Overlay を開いて取り込みスタート
    setOpen(true);
    reset();

    try {
      const { uploaded, failed } = await uploadPhotosToStorage({
        tripId,
        files,
        onProgress: (p) => setProgress(p), // 0..95
      });

      setUploaded(uploaded);

      // 95%で一旦止める（Overlayが「仕上げをしています…」になる）
      setProgress(95);

      // 🔥 backendへ（one_liner も渡す）
      const r = await importPhotosToPins(tripId, uploaded, oneLiner);
      // ↑ ここは photos.ts 側で第3引数を受け取るようにする（後述）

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

  // ✅ 既存の<input onChange>用: e から files を取り出して startImport に渡すだけ
  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    e.target.value = ""; // 同じ写真を再選択できるように

    await startImport(files); // oneLinerなしで開始（旧導線互換）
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
    startImport, // ボトムシートから直接呼ぶ
  };
}
// close() は「UIを閉じる責任」
// reset() は「状態を初期化する責任」
