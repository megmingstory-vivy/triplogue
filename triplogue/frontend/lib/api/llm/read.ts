import { getSupabaseClient } from "@/lib/supabase/client";

export type ReadTripResponse = {
  trip_id: string;
  status: string;
  title: string | null;
  is_locked: boolean;
  text: string | null;
  generated_at: string | null;
  has_updates_since_generated: boolean;
};

export async function readTrip(tripId: string): Promise<ReadTripResponse> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase client is not initialized");

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const token = session?.access_token;
  if (!token) throw new Error("Not authenticated");

  const res = await fetch(`/api/trips/${tripId}/read`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`readTrip failed: ${res.status} ${text}`);
  }

  return res.json();
}
