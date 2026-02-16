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
};

export default function TripMap({
  pins,
  onMapClick,
  onMarkerClick,
  selectedPinId,
}: TripMapProps) {
  const { isLoaded } = useJsApiLoader({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY!,
  });

  const center = useMemo(() => {
    if (pins.length > 0) {
      return { lat: pins[0].lat, lng: pins[0].lng };
    }
    return { lat: 35.681236, lng: 139.767125 }; // 東京駅 fallback
  }, [pins]);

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
          if (lat && lng) onMapClick({ lat, lng });
        }}
      >
        {pins.map((pin) => (
          <Marker
            key={pin.id}
            position={{ lat: pin.lat, lng: pin.lng }}
            onClick={() => onMarkerClick?.(pin.id)}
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
