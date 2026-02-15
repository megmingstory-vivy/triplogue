// TripEditClient.tsx（クライアントコンポーネント）
//--- 役割：編集UI全部 ---//
// ・カルーセル snap
// ・mapPreviewPinId / activePinId
// ・URLクエリでモーダル開閉
// ・写真アップロード進捗
// ・トースト

"use client";

import { Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export default function TripEditClient({ tripId }: { tripId: string }) {
  const carouselRef = useRef<HTMLDivElement>(null); // カルーセルのDOM（横スクロールするdiv）に直接アクセスするための“取っ手”
  const [currentIndex, setCurrentIndex] = useState(0); // 「いま何枚目を見てるか」を state で持つ

  const dummyPins = [1, 2, 3];

  //--- open/close 関数 ---//
  // ?pinId=123 がURLにあれば → モーダルを開く
  // pinId をURLに追加 → モーダルを開く
  // pinId をURLから消す → モーダルを閉じる
  const router = useRouter(); // push：履歴に残る（戻るで閉じられる）replace：閉じるときに履歴を汚さない
  const pathname = usePathname(); // 今のパスを取得 例)/trips/abc/edit
  const searchParams = useSearchParams(); // 現在のクエリパラメータを取得

  const modalPinId = searchParams.get("pinId"); // URLに ?pinId=xxx があればその値を取る
  //   ある → モーダル開く ない → モーダル閉じる

  const openModal = (pinId: string) => {
    const params = new URLSearchParams(searchParams.toString()); // 今のクエリをコピー
    params.set("pinId", pinId); // pinId を追加（または上書き）
    router.push(`${pathname}?${params.toString()}`, { scroll: false }); // URLを更新 URLは変わってもページはスクロールしない
  };

  //--- closeModal ---//
  const closeModal = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("pinId"); // pinId を削除

    const qs = params.toString(); // クエリが残っているか確認
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }); //replace:今の履歴を上書き push:新しい履歴が増える
  };
  //----------------------//

  const handleScroll = () => {
    const el = carouselRef.current;
    if (!el) return;

    const scrollLeft = el.scrollLeft; // scrollLeft = 左端からどれだけスクロールしたか（px）
    const width = el.clientWidth; // clientWidth = 表示領域の幅（px）
    const index = Math.round(scrollLeft / width); // scrollLeft / width で「何画面ぶん移動したか」が出る
    // Math.round の意味:小数を四捨五入して、一番近いページ番号にする。

    setCurrentIndex(index);
  };

  return (
    <main className="mx-auto min-h-dvh max-w-[680px] px-4 pb-10 lg:px-6">
      {/* Header */}
      <header className="py-4">
        <div className="flex items-center gap-2">
          <h1 className="text-[16px] font-semibold text-zinc-900">旅詳細</h1>
          <span className="rounded-full border border-zinc-200 bg-white px-2 py-[2px] text-[11px] text-zinc-500">
            編集
          </span>
        </div>
      </header>

      {/* Map strip (placeholder) */}
      <section className="rounded-xl border border-zinc-200 bg-zinc-50">
        <div className="aspect-[16/6] w-full rounded-xl flex items-center justify-center text-[12px] text-zinc-400">
          MAP（placeholder）
        </div>
      </section>

      {/* Upload CTA (lucide) */}
      <div className="mt-3">
        <button
          type="button"
          className="inline-flex items-center gap-1 text-[13px] text-zinc-500 hover:text-zinc-700"
          onClick={() => {
            // TODO: 後で実装（Supabase upload）
            alert("写真追加（未実装）");
          }}
        >
          <Plus size={14} strokeWidth={2} />
          写真を追加
        </button>
      </div>

      {/* Pins list */}
      <section className="mt-6">
        <div className="mb-2 flex items-end justify-between">
          <h2 className="text-[13px] font-medium text-zinc-800">ピン一覧</h2>
        </div>

        <div className="relative">
          {/* fade */}
          <div className="pointer-events-none absolute left-0 top-3 bottom-8 w-10 bg-gradient-to-r from-zinc-50 to-transparent" />
          <div className="pointer-events-none absolute right-0 top-3 bottom-8 w-10 bg-gradient-to-l from-zinc-50 to-transparent" />

          <div
            ref={carouselRef}
            onScroll={handleScroll}
            className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [-webkit-overflow-scrolling:touch]"
          >
            {/* ・snap-x：横方向にスナップ */}
            {/* ・snap-mandatory：スクロール後に必ずスナップ位置に吸着 */}
            {/* ・-webkit-overflow-scrolling:touch：iOSでスクロールがヌルっとなる */}

            {dummyPins.map((n) => (
              <div key={n} className="w-full shrink-0 snap-center px-4 pb-2">
                {/* w-full shrink-0：1枚が「画面幅ちょうど」、縮まない */}

                <button
                  type="button"
                  onClick={() => openModal(String(n))} // 「このカードがクリックされたら、その番号をURLに入れてモーダルを開く」
                  className="mx-auto block w-full max-w-[620px] rounded-2xl border border-zinc-200 bg-white p-3 text-left hover:border-zinc-300"
                >
                  <div className="mb-2 text-[12px] text-zinc-500">Day1 昼</div>

                  <div className="flex h-[160px] items-center justify-center rounded-xl bg-zinc-100 text-[12px] text-zinc-400">
                    PHOTO #{n}
                  </div>

                  <div className="mt-3">
                    <div className="text-[13px] font-medium text-zinc-900">
                      場所名
                    </div>
                    <div className="mt-1 text-[13px] text-zinc-600">
                      ひとこと…
                    </div>
                  </div>
                </button>
              </div>
            ))}
          </div>

          <div className="mt-2 text-center text-[12px] text-zinc-400">
            {currentIndex + 1} / {dummyPins.length}
          </div>
        </div>
      </section>

      {/*----- モーダル -----*/}
      {modalPinId && (
        <div className="fixed inset-0 z-50">
          {/* overlay */}
          <button
            type="button"
            className="absolute inset-0 bg-black/20"
            onClick={closeModal}
            aria-label="close"
          />

          {/* modal */}
          <div className="absolute left-1/2 top-1/2 w-[92%] max-w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-4 shadow-lg">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[13px] text-zinc-500">ピン</div>
                <div className="mt-1 text-[15px] font-medium text-zinc-900">
                  pinId: {modalPinId}
                </div>
              </div>

              <button
                type="button"
                className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
                onClick={closeModal}
                aria-label="close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 text-[13px] text-zinc-600">
              ここに「場所名 /
              ひとこと」の入力や「位置を編集」「順番を変更」が入ります（次ステップ）。
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
