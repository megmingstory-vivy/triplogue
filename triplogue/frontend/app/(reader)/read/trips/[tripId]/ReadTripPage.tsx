//--- このページでやっていること ---//
// 1. tripId を受け取る
// 2. 仮の model（あとでAPI）から generatedText を段落に分割
// 3. 未加入なら本文は表示せず、境界だけを出す
// 4. EXIFなし写真があるなら、本文末尾に注記を出す
// 5. 「更新する」を押すと、その場で インライン確認が出る
// 6. 「更新する（確定）」でAPI更新を走らせ、成功したら先頭へ戻す
// 7. 下部CTAで編集画面へ

"use client";

import { useSearchParams } from "next/navigation"; // test用
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import { ArrowLeft, RefreshCcw } from "lucide-react";
import { generateTrip, readTrip, regenerateTrip } from "@/lib/api/llm";

//--- このページで必要な情報をひとまとめにした “読み取り用モデル” ---//
type TripReadModel = {
  tripId: string;
  generatedText: string; // 仮文章
  hasExiflessPhotos: boolean;
  isSubscribed: boolean; // サブスク判定（仮）
  isOnline: boolean; // オフライン判定（仮）
  introLine: string; // 段落0（冒頭1行）
};

//--- EXIFなし注記 ---//
const EXIFLESS_NOTE =
  "日時や場所を特定できない写真も、この旅の記録に含まれている。";

//--- 文章を段落に分ける関数 ---//
function splitParagraphs(text: string) {
  return text
    .split(/\n{2,}/) // 空行で分割
    .map((p) => p.trim()) // 前後の空白を削る
    .filter(Boolean); // 空を消す
}
// あとでAPIに置き換えるための土台
// useMemo: tripId が変わったときだけ別の旅になる
export default function ReadTripPage({ tripId }: { tripId: string }) {
  const router = useRouter();
  const topRef = useRef<HTMLDivElement | null>(null);

  //--- test用 ---//
  const searchParams = useSearchParams();

  const isSubscribed = searchParams.get("sub") === "1"; // サブスク加入・未加入
  const isOnline = searchParams.get("online") !== "0"; // オフライン
  const hasExiflessPhotos = searchParams.get("exifless") === "1"; // EXIFなし写真あり
  const hasText = searchParams.get("text") !== "0"; // test用: text=0 なら文章なし

  // ---- 仮データ（あとでAPIに差し替える）----
  const model: TripReadModel = useMemo(
    () => ({
      tripId,
      generatedText: hasText
        ? [
            "朝、駅のホームで風が少し強かった。",
            "昼は海沿いを歩いた。遠くで犬の鳴き声がした。",
            "夕方、店先の光が増えてきて、足が自然に止まった。",
            "夜、帰り道の途中で同じ看板を二度見た。",
          ].join("\n\n")
        : "",
      hasExiflessPhotos,
      isSubscribed,
      isOnline,
      introLine: "10月、鎌倉周辺の旅",
    }),
    [tripId, hasExiflessPhotos, isSubscribed, isOnline, hasText],
  );

  // APIで生成した文章を画面に反映 2/19追加さいとみ
  const [generatedText, setGeneratedText] = useState<string>(
    model.generatedText,
  );
  const [localSubscribed, setLocalSubscribed] = useState(false);

  const effectiveSubscribed = model.isSubscribed || localSubscribed;

  //----- サブスク境界をつくる -----generatedText から作るようmodel削除2/19さいとみ//
  const allParagraphs = useMemo(
    () => splitParagraphs(generatedText),
    [generatedText],
  );

  // ----- 本文があるか判定 ------//
  const hasGeneratedText = allParagraphs.length > 0;

  // ------ 更新フロー状態 ------//
  const [confirmOpen, setConfirmOpen] = useState(false); // confirmOpen = 確認UIを出すか
  const [isUpdating, setIsUpdating] = useState(false); // isUpdating = 更新中か（連打防止・本文操作禁止）

  // ----- まとめる（生成）フロー状態 -----//
  const [genModalOpen, setGenModalOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const canGenerate = model.isOnline && !isGenerating;

  // オフラインでは更新を抑制（仕様：非表示 or 非活性）
  const canUpdate = model.isOnline && !isUpdating; //オンラインで更新中じゃないときだけ押せる

  // “更新する” 押した直後の位置にインライン確認を出すための目印
  // - 「更新する」を押したら確認が出る
  // - でも確認が画面外だと迷子になる
  // - だから 確認が開いた瞬間に、その付近へスクロールする
  const confirmAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (confirmOpen) {
      confirmAnchorRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [confirmOpen]);

  //--- 「更新する」を押した時 ---//
  //   オフラインなら何もしない。オンラインなら確認を開く。
  const onClickUpdate = () => {
    if (!model.isOnline) return;
    setConfirmOpen(true);
  };

  //--- 実際の更新処理 runUpdate ---//
  const runUpdate = async () => {
    if (!tripId || tripId === "undefined") return;

    // UI : 確認を閉じて「更新中」にする
    setConfirmOpen(false);
    setIsUpdating(true);

    // 仕様：最低1秒は更新中に見せる UIが瞬間で終わると「押せた？失敗？」になるため。
    const minDuration = new Promise((r) => setTimeout(r, 1000));

    //--- 「最低1秒」+「API完了」両方が終わったら次へ ---//
    try {
      // regenerate API
      const apiCall = regenerateTrip(tripId);

      const [, result] = await Promise.all([minDuration, apiCall]);

      // mixed keys 吸収
      const newText = (result.generated_text ?? result.text ?? "").toString();

      setGeneratedText(newText);

      // 成功時：先頭へ
      topRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
    } catch (e) {
      console.error(e);
    } finally {
      setIsUpdating(false);
    }
  };

  //----- 生成処理 -----2/19APIへ差し替えさいとみ//
  const runGenerate = async () => {
    if (!tripId || tripId === "undefined") return;

    setGenModalOpen(false);
    setIsGenerating(true);

    const minDuration = new Promise((r) => setTimeout(r, 1000));

    try {
      // API呼び出し（生成＆保存）
      const apiCall = generateTrip(tripId);

      const [, result] = await Promise.all([minDuration, apiCall]);

      // 生成結果をこのページに反映
      setGeneratedText(result.generated_text ?? "");

      // 生成後：先頭へ
      topRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
    } catch (e) {
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  // tripIdがない場合のガード関数
  const onGoEdit = () => {
    if (!tripId || tripId === "undefined") return;
    router.push(`/trips/${tripId}/edit`);
  };

  function GenerateConfirmModal({
    open,
    disabled,
    onClose,
    onConfirm,
  }: {
    open: boolean;
    disabled: boolean;
    onClose: () => void;
    onConfirm: () => void;
  }) {
    if (!open) return null;

    //----- モーダル GenerateConfirmModal -----//
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 px-5"
        role="dialog"
        aria-modal="true"
      >
        <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
          <div className="text-[15px] font-semibold text-zinc-900">
            旅をまとめますか？
          </div>

          <div className="mt-3 text-[13px] leading-6 text-zinc-600">
            写真と記録から、旅を文章にまとめます。
            <br />
            <span className="text-zinc-500">
              内容はあとで何度でも更新できます。
            </span>
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-3 py-1.5 text-[13px] text-zinc-600 hover:bg-zinc-50 active:bg-zinc-100"
            >
              戻る
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={disabled}
              className="rounded-full border border-zinc-300 px-3 py-1.5 text-[13px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              まとめる
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-white text-zinc-900">
      <div ref={topRef} />

      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-zinc-200/60 bg-white/70 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-[640px] items-center px-4 sm:px-6">
          <button
            type="button"
            aria-label="戻る"
            onClick={() => router.push("/trips")}
            className="rounded-md px-2 py-1 text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200"
          >
            <ArrowLeft className="w-4 h-4 opacity-70" />
          </button>
        </div>
      </header>

      {/* Body */}
      <main className="mx-auto max-w-[640px] px-5 pb-40 pt-6 sm:px-6">
        {/* Text */}
        <section
          className={[
            "text-[16px] leading-[1.8] sm:text-[17px]",
            effectiveSubscribed && isUpdating
              ? "pointer-events-none select-none opacity-70"
              : "", // 更新中に本文を触れなくする
          ].join(" ")}
        >
          {/* 冒頭0行目 */}
          {effectiveSubscribed && hasGeneratedText && (
            <p className="mt-12 mb-[1.3em] text-[15px] leading-[1.8] text-zinc-500">
              {model.introLine}
            </p>
          )}

          {/* 本文 */}
          {effectiveSubscribed &&
            hasGeneratedText &&
            allParagraphs.map((p, idx) => (
              <p
                key={idx}
                className={[
                  "mb-[1.3em] whitespace-pre-wrap",
                  idx === 0 ? "mt-10" : "",
                ].join(" ")}
              >
                {p}
              </p>
            ))}

          {/* 文章化待ちゲート（加入済みだが文章がない場合） */}
          {effectiveSubscribed && !hasGeneratedText && (
            <div className="my-10 py-10 text-center">
              <div className="text-[14px] leading-6 text-zinc-700">
                この旅は、まだ文章になっていません。
                <br />
                <span className="text-zinc-500">
                  写真と記録から、文章をつくります。
                </span>
              </div>

              {model.isOnline ? (
                <button
                  type="button"
                  disabled={!canGenerate}
                  onClick={() => setGenModalOpen(true)}
                  className="mt-5 rounded-full border border-zinc-300 px-4 py-2 text-[14px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  まとめる
                </button>
              ) : (
                <div className="mt-5 text-[13px] text-zinc-400">
                  （オフライン中はまとめられません）
                </div>
              )}
            </div>
          )}

          {/*--- 未加入の境界 ---*/}
          {/* 未加入 かつ まだ隠れてる段落があるという条件 */}
          {!effectiveSubscribed && (
            <div className="my-10 border-zinc-200 py-10 text-center">
              <div className="text-[14px] leading-6 text-zinc-700">
                この先は、旅を文章として
                <br />
                読み返す体験になります。
              </div>
              <button
                type="button"
                className="mt-5 rounded-full border border-zinc-300 px-4 py-2 text-[14px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100"
                disabled={!tripId || tripId === "undefined"}
                onClick={async () => {
                  if (!tripId || tripId === "undefined") return;
                  try {
                    const result = await readTrip(tripId);
                    setGeneratedText(result.text ?? "");
                    setLocalSubscribed(true); // このページ内で“読める状態”にする
                    topRef.current?.scrollIntoView({
                      behavior: "auto",
                      block: "start",
                    });
                  } catch (e) {
                    console.error(e);
                    alert(e instanceof Error ? e.message : "read failed");
                  }
                }}
              >
                読む
              </button>
            </div>
          )}

          {/* EXIFなし注記（本文の最後の段落のあと／更新するの前） */}
          {effectiveSubscribed &&
            hasGeneratedText &&
            model.hasExiflessPhotos && (
              <div className="mt-14 text-[13px] leading-6 text-zinc-500">
                {EXIFLESS_NOTE}
              </div>
            )}

          {/* “更新する” の位置（アンカー） */}
          {effectiveSubscribed && hasGeneratedText && (
            <>
              <div
                ref={confirmAnchorRef}
                className="mt-20
               text-center"
              >
                {model.isOnline ? (
                  <button
                    type="button"
                    onClick={onClickUpdate}
                    disabled={!canUpdate}
                    className="group inline-flex items-center gap-2 text-[13px] text-zinc-400 hover:text-zinc-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    文章を更新する
                    <RefreshCcw className="w-4 h-4 transition-transform group-hover:rotate-90" />
                  </button>
                ) : (
                  <div className="text-[13px] text-zinc-400">
                    （オフライン中は更新できません）
                  </div>
                )}
              </div>

              {/* インライン確認 */}
              {confirmOpen && (
                <div className="mt-4 border-zinc-200 py-4 text-[13px] text-center text-zinc-700">
                  <div className="leading-6">
                    新しい記録を含めて、文章を更新しますか？
                    <br />
                    <span className="text-zinc-500">
                      （現在の文章は置き換えられます）
                    </span>
                  </div>
                  <div className="mt-3 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={runUpdate}
                      className="rounded-full border border-zinc-300 px-3 py-1.5 text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100"
                    >
                      更新する
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmOpen(false)}
                      className="rounded-full px-3 py-1.5 text-zinc-600 hover:bg-zinc-50 active:bg-zinc-100"
                    >
                      今はしない
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>

        {/* Bottom CTA */}
        <div className="fixed inset-x-0 bottom-0 z-20 bg-white/85 backdrop-blur">
          <div className="mx-auto max-w-[640px] px-5 pb-6 pt-3 sm:px-6">
            <div className="border-t border-zinc-200 pt-4">
              <Button
                onClick={onGoEdit}
                disabled={!tripId || tripId === "undefined"}
              >
                旅の記録を見る
              </Button>
            </div>
          </div>
        </div>
      </main>

      {/* モーダル */}
      <GenerateConfirmModal
        open={genModalOpen}
        disabled={!canGenerate}
        onClose={() => setGenModalOpen(false)}
        onConfirm={runGenerate}
      />
    </div>
  );
}
