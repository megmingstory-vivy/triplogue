// components/photo/usePhotoImportFlow.ts

//----- 写真取り込みフロー ----------
// 選択後に Overlay open → 進捗 → 結果

"use client";

import { useRef, useState } from "react";
import { importPhotosToPins } from "@/lib/api/photos";
import {
  uploadPhotosToStorage,
  type UploadedPhoto,
} from "@/lib/photo/uploadToStorage";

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

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files; // ①選択された写真たちを取得
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);

    e.target.value = ""; // ②失敗した時など、同じ写真を再選択できるように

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

      console.log("uploaded result:", uploaded);

      setUploaded(uploaded);

      // 95%で一旦止める（Overlayが「仕上げをしています…」になる）
      setProgress(95);

      // 🔥 backendへ
      const r = await importPhotosToPins(tripId, uploaded);
      console.log("import result:", r); // log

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
  };
}
// close() は「UIを閉じる責任」
// reset() は「状態を初期化する責任」
