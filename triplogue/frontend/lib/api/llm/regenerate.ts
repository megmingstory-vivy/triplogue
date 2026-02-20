import { getSupabaseClient } from "@/lib/supabase/client";

export type RegenerateTripResponse = {
  trip_id: string;
  generated_at: string | null;
  generated_text?: string | null;
  text?: string | null;
};

export async function regenerateTrip(
  tripId: string,
): Promise<RegenerateTripResponse> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase client is not initialized");

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const token = session?.access_token;
  if (!token) throw new Error("Not authenticated");

  const res = await fetch(`/api/trips/${tripId}/regenerate`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`regenerateTrip failed: ${res.status} ${text}`);
  }

  return res.json();
}
