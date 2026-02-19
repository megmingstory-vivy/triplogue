// lib/api/trips.ts
// API呼び出し,fetchだけ担当

export type Trip = {
  id: string;
  title: string | null;
  status: "active" | "archived";
};

export async function fetchTrips(token: string) {
  const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!API_BASE) throw new Error("API base URL not set");

  const res = await fetch(`${API_BASE}/api/trips`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text}`);
  }

  const json = JSON.parse(text);

  // ここで「配列」に正規化して返す
  if (Array.isArray(json)) return json;
  if (Array.isArray(json?.data)) return json.data;
  if (Array.isArray(json?.trips)) return json.trips;

  // 想定外の形なら落として気づけるようにする
  throw new Error(`Unexpected trips response: ${text}`);
}

//-----------------------//
//      新しい旅の作成      //
//-----------------------//
export async function createTrip(token: string) {
  console.log("token head:", token?.slice(0, 12)); //デバッグ用
  // ① .env に API のURLが入っているか確認
  const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!API_BASE) throw new Error("API base URL not set");

  // タイムアウト設定
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000); // 10秒

  try {
    // ② fetchでバックエンドへ「私はこのユーザーです」と名乗る
    const res = await fetch(`${API_BASE}/api/trips`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({}), // MVPでは空
      signal: controller.signal,
    });

    // ③ エラーハンドリング
    if (!res.ok) {
      throw new Error(`Failed to create trip: ${res.status}`);
    }

    // ④ レスポンス型
    return res.json() as Promise<{
      trip: {
        id: string;
        status: "active" | "archived";
        title: string | null;
        generated_at?: string | null;
        has_generated_text?: boolean;
        has_updates_since_generated?: boolean;
      };
    }>;
  } finally {
    clearTimeout(timer); // 後始末
  }
}
//---------------------------//
//.     activeな旅を取得.      //
//---------------------------//
export async function getActiveTrip(token: string) {
  // ① .env に API のURLが入っているか確認
  const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!API_BASE) throw new Error("API base URL not set");

  // ② fetchでバックエンドへ「私はこのユーザーです」と名乗る
  // - GETリクエスト
  // - AuthorizationヘッダーにJWTを付ける
  const res = await fetch(`${API_BASE}/api/trips/active`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  // ③ エラーハンドリング
  if (!res.ok) {
    throw new Error(`Failed to get active trip: ${res.status}`);
  }

  // ④ レスポンス型
  // trip 自体が null になりうる
  return res.json() as Promise<{
    trip: {
      id: string;
      status: "active" | "archived";
      title: string | null;
      generated_at?: string | null;
      has_generated_text?: boolean;
      has_updates_since_generated?: boolean;
    } | null;
  }>;
}

//---------------------------//
//     LLM生成（読む）        //
//---------------------------//
export async function generateTrip(token: string, tripId: string) {
  const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!API_BASE) throw new Error("API base URL not set");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000); // 30秒（生成なので少し長め）

  try {
    const res = await fetch(`${API_BASE}/api/trips/${tripId}/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      // body が不要なら消してOK（バックが body なし対応ならそのままで問題なし）
      body: JSON.stringify({}),
      signal: controller.signal,
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Failed to generate: ${res.status}: ${text}`);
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
