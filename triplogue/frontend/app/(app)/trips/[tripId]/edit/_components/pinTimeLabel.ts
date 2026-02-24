// app/(app)/trips/[tripId]/edit/_components/pinTimeLabel.ts
import type { Pin } from "@/lib/api/pins";

export function formatTimeBucket(bucket: Pin["time_bucket"]) {
  switch (bucket) {
    case "morning":
      return "朝";
    case "afternoon":
      return "昼";
    case "evening":
      return "夕";
    case "night":
      return "夜";
    default:
      return null;
  }
}

export function formatPinTimeLabel(pin: Pin | null) {
  if (!pin) return "日時未設定";
  const day = pin.day_index != null ? `${pin.day_index + 1}日目` : null;
  const bucket = formatTimeBucket(pin.time_bucket);

  if (day && bucket) return `${day}・${bucket}`;
  if (day) return day;
  if (bucket) return bucket;
  return "日時未設定";
}

//--- 「1日目・昼」を occurred_at から作る関数 ---//

// function pad2(n: number) {
//   return String(n).padStart(2, "0");
// }

function bucketFromHour(h: number) {
  if (h < 10) return "朝";
  if (h < 15) return "昼";
  if (h < 18) return "夕";
  return "夜";
}

// "2/24" or "2/24  朝"（スペース区切り）
function formatFromOccurredAt(occurredAt: string) {
  const d = new Date(occurredAt);
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const h = d.getHours();
  const min = d.getMinutes();

  // 「00:00なら日付のみ」にする
  if (h === 0 && min === 0) {
    return `${m}/${day}`; // 日付のみ
  }

  // 時刻がある前提でも、UIルールとして「時刻が任意」なので
  // ここでは hour から time bucket を出す。ただし「日付だけにしたい」場合は下の条件で抑制
  const bucket = bucketFromHour(d.getHours());

  // もし「時刻未設定」を区別できる状態（例: timeだけ空で日付だけ入れるUI）にするなら
  // その場合は occurred_at ではなく date_only を別カラムで持つ
  // 今は occurred_at しかないので、いったん bucket も表示
  return `${m}/${day} ${bucket}`;
}

// 一覧用：未設定は空文字
export function formatPinLabelForCard(pin: Pick<Pin, "occurred_at"> | null) {
  if (!pin?.occurred_at) return "";
  return formatFromOccurredAt(pin.occurred_at);
}

// モーダル用：未設定は「日時未設定」
export function formatPinLabelForModal(pin: Pick<Pin, "occurred_at"> | null) {
  if (!pin?.occurred_at) return "日時未設定";
  return formatFromOccurredAt(pin.occurred_at);
}
