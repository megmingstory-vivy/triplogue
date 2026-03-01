"use client";

import CloseButton from "@/components/ui/CloseButton";
import {
  GoogleMap,
  Marker,
  OverlayView,
  useJsApiLoader,
} from "@react-google-maps/api";
import { useMemo } from "react";

/* ====== ここが地図のピンの形（色は別途下のほう） ====== */
const pinSvg = (fill: string, stroke = "white") => `
<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
  <defs>
    <filter id="shadow" x="-40%" y="-40%" width="180%" height="180%">
      <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#000" flood-opacity="0.25"/>
    </filter>
  </defs>
  <g filter="url(#shadow)">
    <path d="M22 42c6.8-9.7 13-15.6 13-25.1C35 9.2 29.2 4 22 4S9 9.2 9 16.9C9 26.4 15.2 32.3 22 42z"
      fill="${fill}" stroke="${stroke}" stroke-width="3" />
  </g>
</svg>`;

const iconFor = (color: string) => ({
  url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(pinSvg(color))}`,
  scaledSize: new google.maps.Size(30, 30),
  anchor: new google.maps.Point(15, 30), // 先端が座標に刺さる
});
/* ====== ここまで追加 ====== */

type Pin = {
  id: string;
  lat: number;
  lng: number;
  location_name?: string | null;
  one_liner?: string | null;
};

type TripMapProps = {
  pins: Pin[];
  onMapClick?: (coords: { lat: number; lng: number }) => void;

  onPinClick?: (pinId: string | null) => void;

  selectedPinId?: string | null;

  // マーカーのドラッグ終了で座標を返す
  onPinDragEnd?: (pinId: string, coords: { lat: number; lng: number }) => void;

  // 編集画面だけドラッグ可能にしたいならフラグで制御
  draggableMarkers?: boolean;
};

export default function TripMap({
  pins,
  onMapClick,
  onPinClick,
  selectedPinId,
  onPinDragEnd,
  draggableMarkers = false,
}: TripMapProps) {
  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!,
  });
  const mapId = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
  const selectedPin = useMemo(() => {
    if (!selectedPinId) return null;
    return pins.find((p) => p.id === selectedPinId) ?? null;
  }, [pins, selectedPinId]);

  const center = useMemo(() => {
    // 選択中ピンが有効なら中心に
    if (
      selectedPin &&
      Number.isFinite(selectedPin.lat) &&
      Number.isFinite(selectedPin.lng)
    ) {
      return { lat: selectedPin.lat, lng: selectedPin.lng };
    }

    // それ以外は「最初の有効ピン」
    const first = pins.find(
      (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng),
    );
    if (first) return { lat: first.lat, lng: first.lng };

    return { lat: 35.681236, lng: 139.767125 }; // 東京駅 fallback
  }, [pins, selectedPin]);

  if (!isLoaded) return <div>Loading map...</div>;

  return (
    <div style={{ width: "100%", height: "100%" }}>
      <GoogleMap
        mapContainerStyle={{ width: "100%", height: "100%" }}
        center={center}
        zoom={12}
        onClick={(e) => {
          // まず選択中ピンを閉じる
          onPinClick?.(null);

          if (!onMapClick) return;

          const lat = e.latLng?.lat();
          const lng = e.latLng?.lng();
          if (lat != null && lng != null) {
            onMapClick({ lat, lng });
          }
        }}
        options={{
          mapId,
          styles: [
            { elementType: "geometry", stylers: [{ saturation: -60 }] },
            {
              elementType: "labels.text.fill",
              stylers: [{ color: "#6b7280" }],
            },
          ],
        }}
      >
        {pins
          .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
          .map((pin) => (
            <Marker
              key={pin.id}
              position={{ lat: pin.lat, lng: pin.lng }}
              onClick={() => onPinClick?.(pin.id)}
              draggable={draggableMarkers}
              onDragEnd={(e) => {
                if (!onPinDragEnd) return;
                const lat = e.latLng?.lat();
                const lng = e.latLng?.lng();
                if (lat == null || lng == null) return;
                onPinDragEnd(pin.id, { lat, lng });
              }}
              // ↓ここで色変えられるよ！
              icon={
                selectedPinId === pin.id
                  ? iconFor("#5b5634ff") // 選択中は青
                  : iconFor("#9D8F3A") // 通常はダークグレー
              }
            />
          ))}

        {/* 選択中ピンのカード（OverlayView） */}
        {selectedPin &&
        Number.isFinite(selectedPin.lat) &&
        Number.isFinite(selectedPin.lng) ? (
          <OverlayView
            position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
            mapPaneName={OverlayView.OVERLAY_MOUSE_TARGET} // クリックを拾えるpane
            getPixelPositionOffset={(w, h) => ({
              x: -(w / 2), // 中央揃え
              y: -(h + 44), // ピンの上に浮かせる（調整値）
            })}
          >
            <div className="pointer-events-auto">
              <div className="min-w-[220px] max-w-[260px] rounded-2xl border border-zinc-200 bg-white/95 shadow-lg backdrop-blur px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-semibold text-zinc-900">
                      {selectedPin.location_name ?? "場所を記録できます"}
                    </div>

                    {selectedPin.one_liner ? (
                      <div className="mt-1 line-clamp-2 text-[12px] leading-5 text-zinc-600">
                        {selectedPin.one_liner}
                      </div>
                    ) : (
                      <div className="mt-1 text-[12px] leading-5 text-zinc-400">
                        ひとことメモを追加できます
                      </div>
                    )}
                  </div>

                  {/* CloseButton を使うのがおすすめ */}
                  <CloseButton
                    onClick={() => onPinClick?.(null)}
                    className="h-8 w-8 text-zinc-500 hover:bg-zinc-100"
                  />
                </div>
              </div>
            </div>
          </OverlayView>
        ) : null}
      </GoogleMap>
    </div>
  );
}
