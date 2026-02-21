// frontend/app/(reader)/read/trips/[tripId]/ReadTripPage.tsx

//--- このページでやっていること ---//
// 1. tripId を受け取る
// 2. 仮の model（あとでAPI）から generatedText を段落に分割
// 3. 未加入なら本文は表示せず、境界だけを出す
// 4. EXIFなし写真があるなら、本文末尾に注記を出す
// 5. 「更新する」を押すと、その場で インライン確認が出る
// 6. 「更新する（確定）」でAPI更新を走らせ、成功したら先頭へ戻す
// 7. 下部CTAで編集画面へ

"use client";

import GenerateConfirmModal from "@/components/trips/GenerateConfirmModal";
import Button from "@/components/ui/button";
import { generateTrip, readTrip, regenerateTrip } from "@/lib/api/llm";
import { ArrowLeft, RefreshCcw } from "lucide-react";
import { useRouter } from "next/navigation"; // test用
import { useEffect, useMemo, useRef, useState } from "react";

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
  //-----------------------//
  //.       state          //
  //-----------------------//
  //----- refs ------//
  const topRef = useRef<HTMLDivElement | null>(null);
  const confirmAnchorRef = useRef<HTMLDivElement | null>(null);

  //----- trip data (API由来) -----//
  const [title, setTitle] = useState<string | null>(null); // introLineの代わり
  const [status, setStatus] = useState<"active" | "archived" | null>(null);
  const [generatedText, setGeneratedText] = useState("");
  const [hasUpdates, setHasUpdates] = useState(false);
  const [hasExiflessPhotos, setHasExiflessPhotos] = useState(false);

  //----- environment / access (仮) -----//
  const [isOnline, setIsOnline] = useState(true); // 既存の判定ロジックがあればそれを使う
  const [localSubscribed, setLocalSubscribed] = useState(false);
  const effectiveSubscribed = localSubscribed;

  // ----- ui flow -----//
  const [booting, setBooting] = useState(true);

  // update flow（更新する）
  const [confirmOpen, setConfirmOpen] = useState(false); // confirmOpen = 確認UIを出すか
  const [isUpdating, setIsUpdating] = useState(false); // isUpdating = 更新中か（連打防止・本文操作禁止）

  // generate flow(まとめる)
  const [genModalOpen, setGenModalOpen] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  //--------------------------------//
  //  derived: 派生値（useMemo/判定）  //
  //--------------------------------//
  //----- サブスク境界をつくる -----//
  const allParagraphs = useMemo(
    () => splitParagraphs(generatedText),
    [generatedText],
  );
  //----- 本文があるか判定 -----//
  const hasGeneratedText = allParagraphs.length > 0;

  //--- オフラインでは更新を抑制（仕様：非表示 or 非活性） ---//
  const canUpdate = isOnline && !isUpdating; //オンラインで更新中じゃないときだけ押せる

  const router = useRouter();

  // “更新する” 押した直後の位置にインライン確認を出すための目印
  // - 「更新する」を押したら確認が出る
  // - でも確認が画面外だと迷子になる
  // - だから 確認が開いた瞬間に、その付近へスクロールする

  useEffect(() => {
    if (confirmOpen) {
      confirmAnchorRef.current?.scrollIntoView({ block: "nearest" });
    }
  }, [confirmOpen]);

  //--- statusが確定するまでのpagebootとarchive判定 ---//
  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!tripId || tripId === "undefined") {
        setBooting(false);
        return;
      }

      try {
        const r = await readTrip(tripId);
        if (cancelled) return;

        setGeneratedText(r.text ?? "");
        setTitle(r.title ?? null);
        setStatus((r.status as any) ?? null);
        setHasUpdates(Boolean(r.has_updates_since_generated));
        // TODO: readTrip のレスポンスに has_exifless_photos を追加したらここで反映する
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tripId]);

  //------------------------//
  //        handler         //
  //------------------------//
  //--- ナビ（onGoEdit） ---//
  // tripIdがない場合のガード関数
  const onGoEdit = () => {
    if (!tripId || tripId === "undefined") return;
    router.push(`/trips/${tripId}/edit`);
  };

  //--- 更新 UI（onClickUpdate）---//
  //「更新する」を押した時 オフラインなら何もしない。オンラインなら確認を開く。
  const onClickUpdate = () => {
    if (!isOnline) return;
    setConfirmOpen(true);
  };

  //--- 実際の更新処理（runUpdate）---//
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
    } catch (e: any) {
      console.error(e);

      // regenerate が 402 ならプランへ
      // lib/api/llm がエラーをどう投げてるか次第
      const msg = String(e?.message ?? "");
      if (msg.includes("402") || msg.toLowerCase().includes("subscription")) {
        router.push("/plans");
        return;
      }
    } finally {
      setIsUpdating(false);
    }
  };

  //--- 生成（runGenerate）---//
  // ・無料枠消費済み → 402
  // ・regenerate
  // ・自動で /plans へ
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
      // 生成後に read して title/status/hasUpdates を揃える
      try {
        const latest = await readTrip(tripId);
        setTitle(latest.title ?? null);
        setStatus(latest.status ?? null);
        setHasUpdates(!!latest.has_updates_since_generated);
      } catch (e) {
        console.error("readTrip after generate failed", e);
      }

      // 生成後：先頭へ
      topRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
    } catch (e: any) {
      if (e?.status === 402) {
        router.push("/plans");
        return;
      }
      console.error(e);
    } finally {
      setIsGenerating(false);
    }
  };

  //--- statusが確定するまでUIを出さない ---//
  if (booting || status === null) {
    return <PageBoot />;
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
          {/* {effectiveSubscribed && hasGeneratedText && (
            <p className="mt-12 mb-[1.3em] text-[15px] leading-[1.8] text-zinc-500">
              {model.introLine}
            </p>
          )} */}
          {hasGeneratedText && title && (
            <p className="mt-12 mb-[1.3em] text-[15px] leading-[1.8] text-zinc-500">
              {title}
            </p>
          )}
          {/* 本文 */}
          {hasGeneratedText &&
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
          {/* ・active旅では「まとめる」は出さない */}
          {/* ・archivedになった旅だけ生成できる */}
          {!hasGeneratedText && (
            <div className="my-10 py-10 text-center">
              <div className="text-[14px] leading-6 text-zinc-700">
                この旅は、まだ文章になっていません。
                <br />
                <span className="text-zinc-500">
                  {status === "archived"
                    ? "写真と記録から文章をつくります。"
                    : "旅を終えると、文章にまとめられます。"}
                </span>
              </div>

              {status === "archived" ? (
                isOnline ? (
                  <button
                    type="button"
                    disabled={!canUpdate}
                    onClick={() => setGenModalOpen(true)}
                    className="mt-5 rounded-full border border-zinc-300 px-4 py-2 text-[14px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    まとめる
                  </button>
                ) : (
                  <div className="mt-5 text-[13px] text-zinc-400">
                    （オフライン中はまとめられません）
                  </div>
                )
              ) : (
                <button
                  type="button"
                  onClick={onGoEdit}
                  className="mt-5 rounded-full border border-zinc-300 px-4 py-2 text-[14px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100"
                >
                  旅を終える（編集へ）
                </button>
              )}
            </div>
          )}
          {/*--- 未加入の境界 ---*/}
          {/* 未加入 かつ まだ隠れてる段落があるという条件 */}
          {/* {!effectiveSubscribed && (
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
          )} */}
          {/* EXIFなし注記（本文の最後の段落のあと／更新するの前） */}
          {hasGeneratedText && hasExiflessPhotos && (
            <div className="mt-14 text-[13px] leading-6 text-zinc-500">
              {EXIFLESS_NOTE}
            </div>
          )}
          {/* “更新する” の位置（アンカー） */}
          {hasGeneratedText && hasUpdates && (
            <>
              <div
                ref={confirmAnchorRef}
                className="mt-20
               text-center"
              >
                {isOnline ? (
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
        disabled={!canUpdate}
        onClose={() => setGenModalOpen(false)}
        onConfirm={runGenerate}
      />
    </div>
  );
}

//----- PageBoot -----//
function PageBoot() {
  return (
    <div className="min-h-dvh bg-white text-zinc-900">
      {/* header placeholder */}
      <div className="h-12 border-b border-zinc-200/60" />

      <main className="mx-auto max-w-[640px] px-5 pt-6 sm:px-6">
        <div className="animate-pulse space-y-5">
          {/* title */}
          <div className="h-6 w-2/3 rounded bg-zinc-200 mb-12" />

          {/* paragraphs */}
          <div className="h-4 w-3/4 rounded bg-zinc-200" />
          <div className="h-4 w-full rounded bg-zinc-200" />
          <div className="h-4 w-5/6 rounded bg-zinc-200" />
          <div className="h-4 w-2/3 rounded bg-zinc-200" />
          <div className="h-4 w-4/5 rounded bg-zinc-200" />
        </div>
      </main>
    </div>
  );
}
