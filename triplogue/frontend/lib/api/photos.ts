// lib/api/photos.ts

//--- importPhotosToPins 関数 -----//
// 1.ログイン中ユーザーのトークンを取る
// 2.写真メタデータをAPIに送る
// 3.作られたpin情報を受け取る
// Storageアップロードはここではやっていない。“ピン生成係への依頼窓口”

import type { UploadedPhoto } from "@/lib/photo/uploadToStorage";
import { getSupabaseClient } from "@/lib/supabase/client";

type ImportResponse = {
  created_pin_ids: string[]; // 何個成功したか
  failed: {
    //何個失敗したか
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
) {
  // Supabase clientを取得
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("supabase_not_configured");

  //  JWTを取得
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("missing_access_token");

  //----- 実際のPOST -----//
  const res = await fetch(`/api/trips/${tripId}/photos/import`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      photos: photos.map((p) => ({
        storage_path: p.storage_path,
        public_url: p.public_url,
      })),
      one_liner: oneLiner ?? null, // ← 追加
    }),
  });

  //   ステータスが200以外なら即失敗, レスポンス本文もログに含める
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`photos_import_failed status=${res.status} body=${text}`);
  }

  return (await res.json()) as ImportResponse;
}

// storage_path → 後で削除や再処理する時に使える
// public_url → 表示に使える
