"use client";

import TripMap from "@/components/maps/TripMap";

type MapPin = { id: string; lat: number; lng: number };

export default function MapPanel({
  pins,
  onMapClick,
}: {
  pins: MapPin[];
  onMapClick?: (coords: { lat: number; lng: number }) => void;
}) {
  return (
    <div className="aspect-[16/6] w-full rounded-sm border border-zinc-200 bg-zinc-50">
      <TripMap pins={pins} onMapClick={onMapClick} />
    </div>
  );
}
