"use client";

import TripMap from "@/components/maps/TripMap";

type MapPin = {
  id: string;
  lat: number;
  lng: number;
  location_name?: string | null;
  one_liner?: string | null;
};

export default function MapPanel({
  pins,
  onMapClick,
  onPinDragEnd,
  selectedPinId,
  onPinClick,
  overlay,
}: {
  pins: MapPin[];
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  onPinDragEnd?: (pinId: string, coords: { lat: number; lng: number }) => void;
  selectedPinId?: string | null;
  onPinClick?: (pinId: string | null) => void;
  overlay?: React.ReactNode;
}) {
  return (
    <div className="relative aspect-[16/8] w-full rounded-sm border border-zinc-200 bg-zinc-50 overflow-hidden">
      <TripMap
        pins={pins}
        onMapClick={onMapClick}
        onPinDragEnd={onPinDragEnd}
        selectedPinId={selectedPinId}
        onPinClick={(pinId) => onPinClick?.(pinId)}
        draggableMarkers={true}
      />

      {overlay ? (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {overlay}
        </div>
      ) : null}
    </div>
  );
}
