"use client";

import TripMap from "@/components/maps/TripMap";

type MapPin = { id: string; lat: number; lng: number };

export default function MapPanel({
  pins,
  onMapClick,
  overlay,
}: {
  pins: MapPin[];
  onMapClick?: (coords: { lat: number; lng: number }) => void;
  overlay?: React.ReactNode;
}) {
  return (
    <div className="relative aspect-[16/8] w-full rounded-sm border border-zinc-200 bg-zinc-50 overflow-hidden">
      <TripMap pins={pins} onMapClick={onMapClick} />

      {overlay ? (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {overlay}
        </div>
      ) : null}
    </div>
  );
}
