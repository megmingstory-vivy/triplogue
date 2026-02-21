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

  const created_pin_ids: string[] = [];
  const failed: ImportResponse["failed"] = [];

  for (const p of photos) {
    if (!p.public_url) {
      failed.push({
        storage_path: getStoragePath(p),
        public_url: "",
        reason: "missing_public_url",
      });
      continue;
    }

    const res = await fetch(`/api/trips/${tripId}/pins`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        one_liner: oneLiner ?? "",
        photo_url: p.public_url,
        lat: fallbackLat ?? null,
        lng: fallbackLng ?? null,
        occurred_at: null,
        location_name: null,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      failed.push({
        storage_path: getStoragePath(p),
        public_url: p.public_url,
        reason: `pin_create_failed status=${res.status} body=${text}`,
      });
      continue;
    }

    const created: { id?: string } = (await res.json()) as { id?: string };
    if (created?.id) created_pin_ids.push(created.id);
    else {
      failed.push({
        storage_path: getStoragePath(p),
        public_url: p.public_url,
        reason: "missing_created_pin_id",
      });
    }
  }

  return {
    created_pin_ids,
    failed,
    success_count: created_pin_ids.length,
    failed_count: failed.length,
  } as ImportResponse;
}
