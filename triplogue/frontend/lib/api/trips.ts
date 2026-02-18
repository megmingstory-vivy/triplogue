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
  const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!API_BASE) throw new Error("API base URL not set");

  const res = await fetch(`${API_BASE}/api/trips`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({}), // MVPでは空
  });

  if (!res.ok) {
    throw new Error(`Failed to create trip: ${res.status}`);
  }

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
}
