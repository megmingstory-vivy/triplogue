// lib/photo/importToBackend.ts
"use client";

import { getSupabaseClient } from "@/lib/supabase/client";

export type PhotosImportItem = {
  public_url: string;
  storage_path?: string | null;
};

export async function importPhotosToBackend(args: {
  tripId: string;
  photos: PhotosImportItem[];
  one_liner?: string | null;
  fallback_lat?: number | null;
  fallback_lng?: number | null;
}) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("supabase_not_configured");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("no_access_token");

  const res = await fetch(`/api/trips/${args.tripId}/photos/import`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      photos: args.photos.map((p) => ({
        public_url: p.public_url,
        storage_path: p.storage_path ?? null,
      })),
      one_liner: args.one_liner ?? null,
      fallback_lat: args.fallback_lat ?? null,
      fallback_lng: args.fallback_lng ?? null,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`photos_import_failed ${res.status} ${text}`);
  }

  return await res.json();
}
