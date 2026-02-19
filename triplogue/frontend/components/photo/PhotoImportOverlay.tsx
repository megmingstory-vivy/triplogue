// PhotoImportOverlay.tsx
// UIだけ（stage: "progress" | "result" と数値を受け取って表示）

"use client";

import { ImagePlus, CheckCircle2 } from "lucide-react";
import Button from "@/components/ui/button";
import CloseButton from "@/components/ui/CloseButton";

type ImportResult = {
  added: number;
  noGeo: number;
  failed: number;
};

type Props = {
  open: boolean;
  stage: "progress" | "result";
  progress: number; // 0-100
  result: ImportResult | null;
  onClose: () => void;
  onReopenPicker: () => void; //もう一度写真を選ぶ
};

export default function PhotoImportOverlay({
  open,
  stage,
  progress,
  result,
  onClose,
  onReopenPicker,
}: Props) {
  if (!open) return null;

  const isDone = stage === "result";
  const isFinishing = !isDone && progress >= 95;

  return (
    <div className="fixed inset-0 z-50 bg-zinc-50 px-4">
      <CloseButton
        onClick={onClose}
        label="close"
        className="absolute right-6 top-6"
      />

      <main className="mx-auto flex min-h-dvh w-full max-w-md items-start pt-28">
        <div className="w-full">
          <div className="flex flex-col items-center text-center">
            {!isDone ? (
              <>
                <ImagePlus className="h-8 w-8 text-zinc-600" />
                <p className="mt-6 text-sm text-zinc-700">
                  {isFinishing
                    ? "仕上げをしています…"
                    : "写真を取り込んでいます…"}
                </p>

                <div className="mt-6 h-2 w-full max-w-[320px] rounded bg-zinc-200">
                  <div
                    className={[
                      "h-2 rounded bg-black transition-all",
                      isFinishing ? "animate-pulse" : "",
                    ].join(" ")}
                    style={{ width: `${progress}%` }}
                  />
                </div>

                <p className="mt-4 text-xs text-zinc-500">{progress}% 完了</p>

                <div className="mt-8 h-14 w-full max-w-[320px]" />
              </>
            ) : (
              <>
                <CheckCircle2 className="h-8 w-8 text-zinc-700" />
                <p className="mt-6 text-sm text-zinc-800">
                  取り込みが完了しました
                </p>

                {result && (
                  <>
                    <div className="mt-4 w-full max-w-[320px] text-sm text-zinc-700 space-y-1">
                      <p>{result.added}枚の写真が、旅に加わりました。</p>

                      {result.noGeo > 0 && (
                        <p className="text-zinc-500">
                          そのうち {result.noGeo}
                          枚は、場所がわかりませんでした。
                        </p>
                      )}

                      {result.failed > 0 && (
                        <p className="text-rose-600">
                          {result.failed}枚は、うまく読み込めませんでした。
                        </p>
                      )}
                    </div>

                    {/* もう一度写真を選ぶボタン */}
                    <button
                      type="button"
                      onClick={onReopenPicker}
                      className="mt-4 text-sm text-zinc-500 hover:text-zinc-800"
                    >
                      もう一度写真を選ぶ
                    </button>
                  </>
                )}

                <div className="mt-8 h-14 w-full max-w-[320px]">
                  <Button
                    type="button"
                    onClick={onClose}
                    className="w-full rounded-full"
                  >
                    閉じる
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
