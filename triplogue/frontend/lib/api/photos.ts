// lib/api/photos.ts

//--- importPhotosToPins 関数 -----//
// 1.ログイン中ユーザーのトークンを取る
// 2.写真メタデータをAPIに送る
// 3.作られたpin情報を受け取る
// Storageアップロードはここではやっていない。“ピン生成係への依頼窓口”

import type { UploadedPhoto } from "@/lib/photo/uploadToStorage";
import { getSupabaseClient } from "@/lib/supabase/client";

type UploadedPhotoWithPath = UploadedPhoto & { storage_path?: string | null };

function getStoragePath(p: UploadedPhoto): string | null {
  const maybe = p as UploadedPhotoWithPath;
  return maybe.storage_path ?? null;
}

type ImportResponse = {
  created_pin_ids: string[]; // 何個成功したか
  failed: {
    storage_path?: string | null;
    public_url: string;
    reason: string;
  }[];
  success_count: number; // どのpinが作られたか
  failed_count: number; // 失敗理由
};

export async function importPhotosToPins(
  tripId: string,
  photos: UploadedPhoto[],
  oneLiner?: string,
  fallbackLat?: number,
  fallbackLng?: number,
) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("supabase_not_configured");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("missing_access_token");

  // photos/import に渡す形に整形
  const payload = {
    photos: photos
      .filter((p) => !!p.public_url)
      .map((p) => ({
        public_url: p.public_url,
        storage_path: (p as any).storage_path ?? null, // UploadedPhotoにある想定
      })),
    one_liner: oneLiner ?? null,
    fallback_lat: fallbackLat ?? null,
    fallback_lng: fallbackLng ?? null,
  };

  const res = await fetch(`/api/trips/${tripId}/photos/import`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });

  const text = await res.text().catch(() => "");
  if (!res.ok) {
    throw new Error(`photos_import_failed ${res.status} ${text}`);
  }

  return JSON.parse(text) as ImportResponse;
}
