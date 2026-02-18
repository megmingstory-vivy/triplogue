"use client";

import { useEffect, useState } from "react";
import { ImagePlus } from "lucide-react";
import Button from "@/components/ui/button";
import CloseButton from "../ui/CloseButton";

type Props = {
  open: boolean;
  onClose: () => void;
};

export default function PhotoImportOverlay({ open, onClose }: Props) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!open) return;

    setProgress(0);

    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 10;
      });
    }, 200);

    return () => clearInterval(interval);
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-zinc-50 px-4">
      {/* ×(固定) */}
      <CloseButton
        onClick={onClose}
        label="close"
        className="absolute right-6 top-6"
      />

      {/* ログインと同じ“紙面幅+上余白” */}
      <main className="mx-auto flex min-h-dvh w-full max-w-md items-start pt-28">
        <div className="w-full">
          {/* 中央ブロック */}
          <div className="flex flex-col items-center text-center">
            <ImagePlus className="h-8 w-8 text-zinc-600" />

            <p className="mt-6 text-sm text-zinc-700">
              写真を取り込んでいます…
            </p>

            <div className="mt-6 h-2 w-full max-w-[320px] rounded bg-zinc-200">
              <div
                className="h-2 rounded bg-black transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>

            <p className="mt-4 text-xs text-zinc-500">{progress}% 完了</p>

            {/* 閉じるボタン */}
            <div className="mt-8 h-14 w-full">
              <Button
                type="button"
                onClick={onClose}
                disabled={progress !== 100}
                className={[
                  "rounded-full",
                  progress === 100
                    ? "opacity-100"
                    : "opacity-0 pointer-events-none",
                ].join(" ")}
              >
                閉じる
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
