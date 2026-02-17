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
import { ArrowLeft, RefreshCcw } from "lucide-react";

//--- このページで必要な情報をひとまとめにした “読み取り用モデル” ---//
type TripReadModel = {
  tripId: string;
  generatedText: string; // 仮文章
  hasExiflessPhotos: boolean;
  isSubscribed: boolean; // サブスク判定（仮）
  isOnline: boolean; // オフライン判定（仮）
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

  // ---- 仮データ（あとでAPIに差し替える）----
  const model: TripReadModel = useMemo(
    () => ({
      tripId,
      generatedText: [
        "朝、駅のホームで風が少し強かった。",
        "昼は海沿いを歩いた。遠くで犬の鳴き声がした。",
        "夕方、店先の光が増えてきて、足が自然に止まった。",
        "夜、帰り道の途中で同じ看板を二度見た。",
      ].join("\n\n"),
      hasExiflessPhotos,
      isSubscribed,
      isOnline,
    }),
    [tripId, hasExiflessPhotos, isSubscribed, isOnline],
  );

  //--- サブスク境界をつくる ---//
  const allParagraphs = useMemo(
    () => splitParagraphs(model.generatedText),
    [model.generatedText],
  );

  // ---- 更新フロー状態 ----
  const [confirmOpen, setConfirmOpen] = useState(false); // confirmOpen = 確認UIを出すか
  const [isUpdating, setIsUpdating] = useState(false); // isUpdating = 更新中か（連打防止・本文操作禁止）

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
    // UI : 確認を閉じて「更新中」にする
    setConfirmOpen(false);
    setIsUpdating(true);

    // 仕様：最低1秒は更新中に見せる UIが瞬間で終わると「押せた？失敗？」になるため。
    const minDuration = new Promise((r) => setTimeout(r, 1000));

    //--- 「最低1秒」+「API完了」両方が終わったら次へ ---//
    try {
      // TODO: API差し替え
      // いまは擬似的に成功/失敗を作る
      const apiCall = new Promise<void>((resolve, reject) => {
        setTimeout(() => {
          const ok = true; // 失敗テストしたいとき false
          ok ? resolve() : reject(new Error("failed"));
        }, 600);
      });

      await Promise.all([minDuration, apiCall]);

      // 成功時：通知なし、先頭へ、全文を置き換え（※今は仮なので置換サンプル）
      topRef.current?.scrollIntoView({ behavior: "auto", block: "start" });

      // 本番ではここで fetchedText を state に入れる
      // setText(fetchedText)
    } catch {
      // 失敗時：本文は変えない、位置も変えない、トーストなし。最後に更新解除
    } finally {
      setIsUpdating(false);
    }
  };
  // tripIdがない場合のガード関数
  const onGoEdit = () => {
    if (!tripId || tripId === "undefined") return;
    router.push(`/trips/${tripId}/edit`);
  };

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
      <main className="mx-auto max-w-[640px] px-5 pb-24 pt-12 sm:px-6">
        {/* Text */}
        <section
          className={[
            "text-[16px] leading-[1.8] sm:text-[17px]",
            model.isSubscribed && isUpdating
              ? "pointer-events-none select-none opacity-70"
              : "", // 更新中に本文を触れなくする
          ].join(" ")}
        >
          {model.isSubscribed &&
            allParagraphs.map((p, idx) => (
              <p
                key={idx}
                className={[
                  "mb-[1.3em] whitespace-pre-wrap",
                  idx === 0 ? "mt-0" : "",
                ].join(" ")}
              >
                {p}
              </p>
            ))}

          {/*--- 未加入の境界 ---*/}
          {/* 未加入 かつ まだ隠れてる段落があるという条件 */}
          {!model.isSubscribed && (
            <div className="my-10 border-y border-zinc-200 py-10 text-center">
              <div className="text-[14px] leading-6 text-zinc-700">
                この先は、旅を文章として
                <br />
                読み返す体験になります。
              </div>
              <button
                type="button"
                className="mt-5 rounded-full border border-zinc-300 px-4 py-2 text-[14px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100"
                onClick={() => router.push("/plans")}
              >
                読む
              </button>
            </div>
          )}

          {/* EXIFなし注記（本文の最後の段落のあと／更新するの前） */}
          {model.isSubscribed && model.hasExiflessPhotos && (
            <div className="mt-14 text-[13px] leading-6 text-zinc-500">
              {EXIFLESS_NOTE}
            </div>
          )}

          {/* “更新する” の位置（アンカー） */}
          {model.isSubscribed && (
            <>
              <div ref={confirmAnchorRef} className="mt-8 text-center">
                {model.isOnline ? (
                  <button
                    type="button"
                    onClick={onClickUpdate}
                    disabled={!canUpdate}
                    className="group inline-flex items-center gap-2 text-[13px] text-zinc-500 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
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
                <div className="mt-4 border-y border-zinc-200 py-4 text-[13px] text-center text-zinc-700">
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

        <div className="mt-24 border-t border-zinc-200 pt-10">
          <div className="mt-24 border-t border-zinc-200 pt-10">
            <button
              type="button"
              onClick={onGoEdit}
              disabled={!tripId || tripId === "undefined"}
              className={[
                "w-full rounded-full border border-zinc-300 bg-zinc-50 px-4 py-3 text-[14px]",
                tripId
                  ? "text-zinc-800 hover:bg-zinc-100 active:bg-zinc-200"
                  : "text-zinc-400 opacity-60 cursor-not-allowed",
              ].join(" ")}
            >
              旅の記録を見る
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
