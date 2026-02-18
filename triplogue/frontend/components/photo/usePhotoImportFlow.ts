// components/photo/usePhotoImportFlow.ts
//----- 写真取り込みフロー -----
// 選択後に Overlay open → 進捗 → 結果

"use client";

import { useRef, useState } from "react";

// ダミー
export type ImportResult = {
  added: number;
  noGeo: number;
  failed: number;
};

export function usePhotoImportFlow() {
  const inputRef = useRef<HTMLInputElement | null>(null); // 隠れている <input type="file" /> をプログラムからクリックするため
  const intervalRef = useRef<number | null>(null); // 進捗 interval の後始末（close時にも止める）

  const [open, setOpen] = useState(false); // Overlay を表示するかどうか
  const [stage, setStage] = useState<"progress" | "result">("progress"); // 進行中なのか、結果表示なのか
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);

  // 🧹 interval 停止
  const stopInterval = () => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  // 🧹 状態だけ掃除
  const reset = () => {
    stopInterval();
    setStage("progress");
    setProgress(0);
    setResult(null);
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
    const files = e.target.files; // ①選択された写真たちを取得
    if (!files || files.length === 0) return;

    e.target.value = ""; // ②失敗した時など、同じ写真を再選択できるように

    // ③Overlay を開いて取り込みスタート
    setOpen(true);
    reset();

    const total = files.length;
    let count = 0;

    // 既存interval止める
    stopInterval();

    // ④ 擬似プログレス
    // 95% までゆっくり進む。最後の 5% を「API完了」に使う。
    intervalRef.current = window.setInterval(() => {
      count++;
      setProgress(Math.min(95, Math.round((count / total) * 95)));

      if (count >= total) {
        stopInterval();
      }
    }, 120);

    // ⑤ APIの代わりの待機
    try {
      await new Promise((r) => setTimeout(r, 1200));

      //   ⑥ 成功 or 失敗
      stopInterval();
      setProgress(100);
      setResult({ added: total, noGeo: 0, failed: 0 });
      setStage("result");
    } catch {
      stopInterval();
      setProgress(100);
      setResult({ added: 0, noGeo: 0, failed: total });
      setStage("result");
    }
  };

  return {
    inputRef,
    open,
    stage,
    progress,
    result,
    openPicker,
    close,
    handleFiles,
    reset,
  };
}

// close() は「UIを閉じる責任」
// reset() は「状態を初期化する責任」
