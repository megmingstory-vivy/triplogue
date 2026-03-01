// lib/photo/uploadToStorage.ts
// やること：写真をアップロードして public_url を返す

"use client";

import { getSupabaseClient } from "@/lib/supabase/client";

export type UploadedPhoto = {
  storage_path: string;
  public_url: string;
};

const BUCKET = "photos";

const makeKey = (tripId: string, file: File, index: number) => {
  const safeName = file.name.replace(/[^\w.\-]+/g, "_");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return `trips/${tripId}/imports/${stamp}/${String(index).padStart(3, "0")}_${safeName}`;
};

export async function uploadPhotosToStorage(args: {
  tripId: string;
  files: File[];
  onProgress?: (percent0to95: number) => void;
}) {
  const { tripId, files, onProgress } = args;

  console.log("uploadPhotosToStorage called", {
    tripId,
    total: files.length,
  });

  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("supabase_not_configured");

  const total = files.length;
  const uploaded: UploadedPhoto[] = [];
  let failed = 0;

  const report = (doneCount: number) => {
    const p = Math.round((doneCount / total) * 95);
    onProgress?.(Math.min(95, Math.max(0, p)));
  };

  for (let i = 0; i < total; i++) {
    const file = files[i];
    const key = makeKey(tripId, file, i);

    console.log("upload start", {
      bucket: BUCKET,
      key,
      name: file.name,
      type: file.type,
    });

    const { error } = await supabase.storage.from(BUCKET).upload(key, file, {
      upsert: false,
      contentType: file.type || "image/jpeg",
      cacheControl: "31536000",
    });

    if (error) {
      console.error("UPLOAD ERROR:", error.message);
      failed++;
      report(i + 1);
      continue;
    }

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(key);
    uploaded.push({ storage_path: key, public_url: data.publicUrl });

    report(i + 1);
  }

  return { uploaded, failed };
}
