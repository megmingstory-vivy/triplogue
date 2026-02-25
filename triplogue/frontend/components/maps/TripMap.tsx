"use client";

import {
  GoogleMap,
  InfoWindow,
  Marker,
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

  // ★MapPanelに合わせる
  onPinClick?: (pinId: string) => void;

  selectedPinId?: string | null;

  // ★マーカーのドラッグ終了で座標を返す
  onPinDragEnd?: (pinId: string, coords: { lat: number; lng: number }) => void;

  // ★任意：編集画面だけドラッグ可能にしたいならフラグで制御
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
          if (!onMapClick) return;
          const lat = e.latLng?.lat();
          const lng = e.latLng?.lng();
          if (lat != null && lng != null) onMapClick({ lat, lng });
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

        {/* ★選択中ピンだけラベルを常時表示 */}
        {selectedPin &&
        Number.isFinite(selectedPin.lat) &&
        Number.isFinite(selectedPin.lng) ? (
          <InfoWindow
            key={selectedPin.id} // ★選択が変わったらInfoWindowを作り直す
            position={{ lat: selectedPin.lat, lng: selectedPin.lng }}
            options={{
              pixelOffset: new google.maps.Size(0, -36), // ピンの上に浮かせる
              disableAutoPan: true, // 地図が勝手に動かない
            }}
          >
            <div style={{ maxWidth: 220 }}>
              <div style={{ fontWeight: 700, lineHeight: 1.2 }}>
                {selectedPin.location_name ?? "場所未設定"}
              </div>
              {selectedPin.one_liner ? (
                <div style={{ fontSize: 12, opacity: 0.9 }}>
                  {selectedPin.one_liner}
                </div>
              ) : null}
            </div>
          </InfoWindow>
        ) : null}
      </GoogleMap>
    </div>
  );
}
