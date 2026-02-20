// lib/api/trips.ts
// API呼び出し,fetchだけ担当
// ・NEXT_PUBLIC_API_BASE_URL 不要

// lib/api/trips.ts
import { getSupabaseClient } from "@/lib/supabase/client";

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

export type TripsListResponse = {
  trips: TripCard[];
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
export async function createTrip(): Promise<{ trip: TripCard }> {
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

// import { getSupabaseClient } from "@/lib/supabase/client";

// export type Trip = {
//   id: string;
//   status: "active" | "archived";
//   title: string | null;
//   generated_at?: string | null;
//   has_generated_text?: boolean;
//   has_updates_since_generated?: boolean;
// };

// export async function fetchTrips(token: string) {
//   const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
//   if (!API_BASE) throw new Error("API base URL not set");

//   const res = await fetch(`${API_BASE}/api/trips`, {
//     headers: { Authorization: `Bearer ${token}` },
//   });

//   const text = await res.text();
//   if (!res.ok) {
//     throw new Error(`HTTP ${res.status}: ${text}`);
//   }

//   const json = JSON.parse(text);

//   // ここで「配列」に正規化して返す
//   if (Array.isArray(json)) return json;
//   if (Array.isArray(json?.data)) return json.data;
//   if (Array.isArray(json?.trips)) return json.trips;

//   // 想定外の形なら落として気づけるようにする
//   throw new Error(`Unexpected trips response: ${text}`);
// }

// //-----------------------//
// //      新しい旅の作成      //
// //-----------------------//
// export async function createTrip(token: string) {
//   console.log("token head:", token?.slice(0, 12)); //デバッグ用
//   // ① .env に API のURLが入っているか確認
//   const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
//   if (!API_BASE) throw new Error("API base URL not set");

//   // タイムアウト設定
//   const controller = new AbortController();
//   const timer = setTimeout(() => controller.abort(), 10_000); // 10秒

//   try {
//     // ② fetchでバックエンドへ「私はこのユーザーです」と名乗る
//     const res = await fetch(`${API_BASE}/api/trips`, {
//       method: "POST",
//       headers: {
//         "Content-Type": "application/json",
//         Authorization: `Bearer ${token}`,
//       },
//       body: JSON.stringify({}), // MVPでは空
//       signal: controller.signal,
//     });

//     // ③ エラーハンドリング
//     if (!res.ok) {
//       throw new Error(`Failed to create trip: ${res.status}`);
//     }

//     // ④ レスポンス型
//     return res.json() as Promise<{
//       trip: {
//         id: string;
//         status: "active" | "archived";
//         title: string | null;
//         generated_at?: string | null;
//         has_generated_text?: boolean;
//         has_updates_since_generated?: boolean;
//       };
//     }>;
//   } finally {
//     clearTimeout(timer); // 後始末
//   }
// }
// //---------------------------//
// //.     activeな旅を取得.      //
// //---------------------------//
// export async function getActiveTrip(token: string) {
//   // ① .env に API のURLが入っているか確認
//   const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
//   if (!API_BASE) throw new Error("API base URL not set");

//   // ② fetchでバックエンドへ「私はこのユーザーです」と名乗る
//   // - GETリクエスト
//   // - AuthorizationヘッダーにJWTを付ける
//   const res = await fetch(`${API_BASE}/api/trips/active`, {
//     method: "GET",
//     headers: {
//       Authorization: `Bearer ${token}`,
//     },
//   });

//   // ③ エラーハンドリング
//   if (!res.ok) {
//     throw new Error(`Failed to get active trip: ${res.status}`);
//   }

//   // ④ レスポンス型
//   // trip 自体が null になりうる
//   return res.json() as Promise<{
//     trip: {
//       id: string;
//       status: "active" | "archived";
//       title: string | null;
//       generated_at?: string | null;
//       has_generated_text?: boolean;
//       has_updates_since_generated?: boolean;
//     } | null;
//   }>;
// }

// //------------------------//
// //       旅の一覧取得.       //
// //------------------------//
// export type TripsListResponse = {
//   trips: Trip[];
// };

// const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
// // 例: http://localhost:8000 みたいに環境変数で分けたいなら使う
// // すでに /api をNextのrewritesでbackendへ流してるなら空でOK

// export async function getTrips(): Promise<TripsListResponse> {
//   const supabase = getSupabaseClient();
//   if (!supabase) throw new Error("supabase_not_configured");

//   const { data } = await supabase.auth.getSession();
//   const token = data.session?.access_token;
//   if (!token) throw new Error("missing_access_token");

//   const res = await fetch(`${API_BASE}/api/trips`, {
//     method: "GET",
//     headers: {
//       Authorization: `Bearer ${token}`,
//     },
//     cache: "no-store", // 一旦は確実に最新
//   });

//   if (!res.ok) {
//     const text = await res.text().catch(() => "");
//     throw new Error(`getTrips_failed:${res.status}:${text}`);
//   }

//   return res.json();
// }
