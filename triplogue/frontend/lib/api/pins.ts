// lib/api/pins.ts
// フロントから backend の pins API を叩くための窓口
// HTTP通信だけを担当するファイル

import { getSupabaseClient } from "@/lib/supabase/client";

// ==============================
// MOVE（ピンのorder index並び替え移動）
// ==============================
export type MoveDirection = "left" | "right";
// ↑ backendが up/down なら "up" | "down" に変える

export type MovePinResponse = {
  pins: Array<{
    id: string;
    order_index: number;
    occurred_at: string | null;
    created_at: string;
    // 必要なら他のfieldも足す
  }>;
};

export async function movePin(params: {
  tripId: string; // ← 呼び出し側の都合で受け取ってもOK（使わない）
  pinId: string;
  direction: MoveDirection;
}) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase client not initialized");

  // ① 認証トークンを取る
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Not authenticated");

  // ② backend API を呼ぶ
  const res = await fetch(`/api/pins/${params.pinId}/move`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ direction: params.direction }),
  });

  // ③ エラーハンドリング
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`movePin failed: ${res.status} ${text}`);
  }

  // move が 204 No Content ならここで落ちるので保険
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return null;

  return res.json();
}

// =============================
// PATCH（編集）地図移動もここ
// =============================
export type PatchPinInput = {
  location_name?: string | null;
  one_liner?: string | null;
  occurred_at?: string | null;
  // ★追加：地図位置更新
  lat?: number | null;
  lng?: number | null;
};

export async function patchPin(pinId: string, patch: PatchPinInput) {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase client not initialized");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Not authenticated");

  const res = await fetch(`/api/pins/${pinId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(patch),
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`patchPin failed: ${res.status} ${text}`);
  }
  if (!text) return null; // 204対策
  return JSON.parse(text);
}

// =============================
// GET（pins一覧）
// =============================
export type Pin = {
  id: string;
  trip_id: string;
  location_name: string | null;
  one_liner: string | null;
  photo_url: string | null;
  lat: number | null;
  lng: number | null;
  order_index: number | null;
  day_index: number | null;
  time_bucket: "morning" | "afternoon" | "evening" | "night" | null;
  occurred_at: string | null;
  created_at: string;
  photo_key_w1200?: string | null;
};

async function getAccessToken(): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase client not initialized");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Not authenticated");

  return token;
}

export async function getPins(tripId: string): Promise<Pin[]> {
  const token = await getAccessToken();
  const res = await fetch(`/api/trips/${tripId}/pins`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  const text = await res.text().catch(() => "");
  if (!res.ok) throw new Error(`getPins failed: ${res.status} ${text}`);

  return JSON.parse(text) as Pin[];
}

// ------------------------------
// create pin (map click用)
// ------------------------------
// 地図でPOST を呼ぶ関数
export async function createPinByMapClick(params: {
  tripId: string;
  lat: number;
  lng: number;
  one_liner?: string;
}) {
  const { tripId, lat, lng, one_liner = null } = params;

  if (!tripId || tripId === "undefined") {
    throw new Error("Invalid tripId");
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase client not initialized");
  }

  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const token = data.session?.access_token;
  if (!token) {
    throw new Error("No access_token");
  }

  const res = await fetch(`/api/trips/${tripId}/pins`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      one_liner,
      location_name: null,
      lat,
      lng,
      photo_url: null,
    }),
  });

  const text = await res.text();

  if (!res.ok) {
    console.error("POST pins failed:", res.status, text);
    throw new Error(`HTTP ${res.status}: ${text}`);
  }

  return JSON.parse(text);
}

// ==============================
// DELETE（ピンの削除) ★ 詳細はlib\api\pins.tsへ
// ==============================
export async function deletePin(pinId: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase client not initialized");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("No access token");

  const res = await fetch(`/api/pins/${pinId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    // 可能ならエラーボディも読む
    const text = await res.text().catch(() => "");
    throw new Error(`Failed to delete pin: ${res.status} ${text}`);
  }
}
