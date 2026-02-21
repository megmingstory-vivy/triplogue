"use client";

import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import Button from "@/components/ui/button";
import CloseButton from "@/components/ui/CloseButton";
import { getSupabaseClient } from "@/lib/supabase/client";

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved?: (message?: string) => void; // トースト用（任意）
  tripId: string; // 2/21POST /api/trips/{trip_id}/pinsのため追加
};

type Status = "loading" | "ready" | "saving";

export default function PinBottomSheet({
  open,
  onClose,
  onSaved,
  tripId,
}: Props) {
  const [status, setStatus] = useState<Status>("loading");
  const [placeName, setPlaceName] = useState<string>("");
  const [memo, setMemo] = useState("");

  // 2/21書き換えPOST /api/trips/{trip_id}/pins
  useEffect(() => {
    if (!open) return;

    // openのたびに初期化
    setStatus("loading");
    setPlaceName("");
    // memoは残したければ消さない。消したいなら setMemo("") もここ。

    if (!navigator.geolocation) {
      setPlaceName("この端末では位置情報が使えません");
      setStatus("ready"); // 保存ボタンを有効にするかは好み。嫌なら "loading" のままにする
      return;
    }

    let cancelled = false;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (cancelled) return;

        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;

        // 地名はまだ取らない（逆ジオが必要）
        setPlaceName(
          `現在地を取得しました（${lat.toFixed(5)}, ${lng.toFixed(5)}）`,
        );
        setStatus("ready");
      },
      (err) => {
        if (cancelled) return;
        console.error(err);
        setPlaceName(
          "現在地の取得に失敗しました（設定で位置情報を許可してください）",
        );
        // 失敗時は保存させないなら ready にしない
        setStatus("ready"); // or "loading" のままにしてもOK
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 0,
      },
    );

    return () => {
      cancelled = true;
    };
  }, [open]);

  const handleSave = async () => {
    if (status !== "ready") return;
    setStatus("saving");

    try {
      // 1) token
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error("Supabase client not initialized");

      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("No access token");

      // 2) geolocation
      if (!navigator.geolocation)
        throw new Error("Geolocation is not supported");

      const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10_000,
          maximumAge: 0,
        });
      });

      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      // 3) POST /api/trips/{tripId}/pins
      const res = await fetch(`/api/trips/${tripId}/pins`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          lat,
          lng,
          // 仕様的に任意なら送ってOK（バック側のモデルに合わせて調整）
          location_name: placeName || null,
          one_liner: memo?.trim() ? memo.trim() : null,
          photo_url: null,
        }),
      });

      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`Failed to create pin: ${res.status} ${text}`);
      }

      onSaved?.("ピンを追加しました");
      onClose();
    } catch (e) {
      console.error(e);
      alert("ピン作成に失敗しました（位置情報 or API）");
      setStatus("ready"); // 戻して再トライできるように
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end">
      {/* 背景 */}
      <button
        type="button"
        aria-label="close overlay"
        className="absolute inset-0 bg-black/20"
        onClick={onClose}
      />

      {/* シート */}
      <div className="relative w-full rounded-t-2xl bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium">現在地にピン</h2>
          <CloseButton onClick={onClose} label="close modal" />
        </div>

        <div className="mt-4 space-y-4">
          {status === "loading" ? (
            <div className="rounded-xl border bg-zinc-50 p-4">
              <div className="text-sm text-zinc-700">
                現在地を取得しています…
              </div>
              <div className="mt-2 h-2 w-28 animate-pulse rounded bg-zinc-200" />
            </div>
          ) : (
            <div className="rounded-xl border bg-zinc-50 p-4">
              <div className="flex items-center gap-2 text-sm text-zinc-800">
                <MapPin className="h-4 w-4 text-zinc-600" />
                <span className="font-medium">{placeName}</span>
              </div>
              <div className="mt-1 text-[12px] text-zinc-500">
                位置はあとで編集できます
              </div>
            </div>
          )}

          <input
            type="text"
            placeholder="未来の自分へのメモ（任意）"
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            disabled={status !== "ready"}
            className="w-full rounded-lg border px-3 py-2 text-sm disabled:bg-zinc-50"
          />

          <Button
            type="button"
            onClick={handleSave}
            disabled={status !== "ready"}
            // className="rounded-lg"
            // Buttonがrounded-fullなので上書き
          >
            {status === "saving" ? "保存中…" : "保存する"}
          </Button>
        </div>
      </div>
    </div>
  );
}
