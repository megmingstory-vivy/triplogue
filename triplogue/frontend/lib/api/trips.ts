// lib/api/trips.ts
// API呼び出し,fetchだけ担当
// ・NEXT_PUBLIC_API_BASE_URL 不要

// lib/api/trips.ts
import { getSupabaseClient } from "@/lib/supabase/client";

// 1件の旅の形
export type TripCard = {
  id: string;
  status: "active" | "archived";
  title: string | null;
  generated_at: string | null;
  has_generated_text: boolean;
  has_updates_since_generated: boolean;
  badge?: string | null;
  cta?: string | null;
  is_locked: boolean;
};

// 一覧API用
export type TripsListResponse = {
  trips: TripCard[];
};

// 単体API用
export type TripResponse = {
  trip: TripCard;
};

async function getAccessToken(): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("supabase_not_configured");

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("missing_access_token");

  return token;
}

//------------------------//
//       旅の一覧取得       //
//------------------------//
export async function getTrips(): Promise<TripsListResponse> {
  const token = await getAccessToken();

  // rewrites 前提: /api/* を叩けば backend に届く
  const res = await fetch("/api/trips", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`getTrips_failed:${res.status}:${text}`);
  }

  return res.json() as Promise<TripsListResponse>;
}

//-----------------------//
//      新しい旅の作成      //
//-----------------------//
export async function createTrip(): Promise<TripResponse> {
  const token = await getAccessToken();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch("/api/trips", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}),
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`createTrip_failed:${res.status}:${text}`);
    }

    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

//---------------------------//
//     activeな旅を取得        //
//---------------------------//
export async function getActiveTrip(): Promise<{ trip: TripCard | null }> {
  const token = await getAccessToken();

  const res = await fetch("/api/trips/active", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`getActiveTrip_failed:${res.status}:${text}`);
  }

  return res.json();
}

// ------------------------- //
//   旅を終了（archivedにする）
// ------------------------- //
// ・DBの status を archived に更新
// ・現在のtrip状態を再取得
// ・生成状態を付加して返す
// export type ArchiveTripResponse = {
//   trip: {
//     id: string;
//     status: "active" | "archived";
//     title: string | null;
//     generated_at?: string | null;
//     has_generated_text?: boolean;
//     has_updates_since_generated?: boolean;
//   };
// };

export async function archiveTrip(tripId: string): Promise<TripResponse> {
  if (!tripId || tripId === "undefined") {
    throw new Error("invalid_trip_id");
  }

  const token = await getAccessToken();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const res = await fetch(`/api/trips/${tripId}/archive`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`archiveTrip_failed:${res.status}:${text}`);
    }

    return res.json();
  } finally {
    clearTimeout(timer);
  }
}

//---------------------------//
//     LLM生成（読む）        //
//---------------------------//
export async function generateTrip(tripId: string) {
  const token = await getAccessToken();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);

  try {
    const res = await fetch(`/api/trips/${tripId}/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}), // バックが body 不要なら消してOK
      signal: controller.signal,
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(`generateTrip_failed:${res.status}:${text}`);
    }

    // 返却が JSON の想定
    return JSON.parse(text) as {
      trip_id: string;
      generated_at: string | null;
      generated_text: string;
    };
  } finally {
    clearTimeout(timer);
  }
}
