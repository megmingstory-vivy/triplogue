"use client";

import { GoogleMap, Marker, useJsApiLoader } from "@react-google-maps/api";
import { useMemo } from "react";

type Pin = {
  id: string;
  lat: number;
  lng: number;
};

type TripMapProps = {
  pins: Pin[];
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  onMarkerClick?: (pinId: string) => void;
  selectedPinId?: string | null;

  // ★追加：マーカーのドラッグ終了で座標を返す
  onPinDragEnd?: (pinId: string, coords: { lat: number; lng: number }) => void;

  // ★任意：編集画面だけドラッグ可能にしたいならフラグで制御
  draggableMarkers?: boolean;
};

export default function TripMap({
  pins,
  onMapClick,
  onMarkerClick,
  selectedPinId,
  onPinDragEnd,
  draggableMarkers = false,
}: TripMapProps) {
  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!,
  });

  const center = useMemo(() => {
    // ★選択中ピンがあればそれを中心にする
    if (selectedPinId) {
      const selected = pins.find((p) => p.id === selectedPinId);
      if (
        selected &&
        Number.isFinite(selected.lat) &&
        Number.isFinite(selected.lng)
      ) {
        return { lat: selected.lat, lng: selected.lng };
      }
    }

    // それ以外は従来どおり「最初の有効ピン」
    const first = pins.find(
      (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng),
    );
    if (first) return { lat: first.lat, lng: first.lng };

    return { lat: 35.681236, lng: 139.767125 }; // 東京駅 fallback
  }, [pins, selectedPinId]);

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
      >
        {pins
          .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
          .map((pin) => (
            <Marker
              key={pin.id}
              position={{ lat: pin.lat, lng: pin.lng }}
              onClick={() => onMarkerClick?.(pin.id)}
              draggable={draggableMarkers}
              onDragEnd={(e) => {
                if (!onPinDragEnd) return;
                const lat = e.latLng?.lat();
                const lng = e.latLng?.lng();
                if (lat == null || lng == null) return;
                onPinDragEnd(pin.id, { lat, lng });
              }}
              icon={
                selectedPinId === pin.id
                  ? "http://maps.google.com/mapfiles/ms/icons/blue-dot.png"
                  : undefined
              }
            />
          ))}
      </GoogleMap>
    </div>
  );
}
