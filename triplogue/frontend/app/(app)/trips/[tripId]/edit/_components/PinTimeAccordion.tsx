// app/(app)/trips/[tripId]/edit/_components/PinTimeAccordion.tsx
"use client";

import { useMemo, useState } from "react";

type Props = {
  label: string; // 例: "1日目・昼"
  occurredAt: string | null; // ISO想定
  disabled?: boolean;
  onApply: (nextOccurredAtISO: string) => void;
};

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toDateTimeParts(iso: string) {
  const d = new Date(iso);
  const yyyy = d.getFullYear();
  const mm = pad2(d.getMonth() + 1);
  const dd = pad2(d.getDate());
  const hh = pad2(d.getHours());
  const mi = pad2(d.getMinutes());
  return { date: `${yyyy}-${mm}-${dd}`, time: `${hh}:${mi}` };
}

function toISOFromLocalParts(date: string, time: string) {
  // date: YYYY-MM-DD, time: HH:mm
  // ローカル時刻として Date を作って ISO に
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mi] = time.split(":").map(Number);
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1, hh ?? 0, mi ?? 0, 0, 0);
  return dt.toISOString();
}

export default function PinTimeAccordion({
  label,
  occurredAt,
  disabled,
  onApply,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);

  const initialParts = useMemo(() => {
    if (!occurredAt) return null;
    try {
      return toDateTimeParts(occurredAt);
    } catch {
      return null;
    }
  }, [occurredAt]);

  const [draftDate, setDraftDate] = useState(() => initialParts?.date ?? "");
  const [draftTime, setDraftTime] = useState(() => initialParts?.time ?? "");

  // 開いた時に「現在値」をドラフトへ反映（effect使わず、イベント内でやる）
  const openPanel = () => {
    if (initialParts) {
      setDraftDate(initialParts.date);
      setDraftTime(initialParts.time);
    } else {
      setDraftDate("");
      setDraftTime("");
    }
    setIsOpen(true);
  };

  const canApply = draftDate.length === 10; // 時刻は任意

  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => (isOpen ? setIsOpen(false) : openPanel())}
        className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left disabled:opacity-50"
      >
        <div className="text-[12px] text-zinc-500">{label}</div>

        <span className="inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600">
          {isOpen ? "閉じる" : "変更"}
        </span>
      </button>

      <div
        className={[
          "overflow-hidden transition-all duration-200 ease-out",
          isOpen ? "max-h-[260px] opacity-100" : "max-h-0 opacity-0",
        ].join(" ")}
      >
        <div
          className={[
            "mt-0 rounded-xl border border-zinc-200 bg-zinc-50 p-3 transition-transform duration-150 ease-out",
            isOpen ? "translate-y-0" : "-translate-y-1",
          ].join(" ")}
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="text-[12px] text-zinc-600">
              日付
              <input
                type="date"
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-[14px] text-zinc-900 outline-none focus:border-zinc-300"
              />
            </label>

            <label className="text-[12px] text-zinc-600">
              時刻
              <div className="relative mt-1">
                <input
                  type="time"
                  value={draftTime}
                  onChange={(e) => setDraftTime(e.target.value)}
                  className={[
                    "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 pr-10 text-[14px] text-zinc-900 outline-none focus:border-zinc-300",
                  ].join(" ")}
                />

                {/* クリア（×） */}
                <button
                  type="button"
                  onClick={() => setDraftTime("")}
                  disabled={!draftTime}
                  aria-label="時刻をクリア"
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100"
                >
                  ×
                </button>
              </div>
            </label>
          </div>

          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              className="rounded-lg px-3 py-2 text-[13px] text-zinc-600 hover:bg-zinc-100"
              onClick={() => setIsOpen(false)}
            >
              キャンセル
            </button>

            <button
              type="button"
              className="rounded-lg bg-zinc-900 px-3 py-2 text-[13px] font-medium text-white hover:bg-zinc-800 disabled:opacity-40"
              disabled={!canApply}
              onClick={() => {
                //   onClick で time 未入力なら "00:00" を入れてPATCHする
                const timeForISO =
                  draftTime && draftTime.length >= 4 ? draftTime : "00:00";
                const nextISO = toISOFromLocalParts(draftDate, timeForISO);
                onApply(nextISO);
                setIsOpen(false);
              }}
            >
              反映
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
