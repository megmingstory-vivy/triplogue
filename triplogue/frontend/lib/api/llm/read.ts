// lib/api/llm/read.ts

import { getSupabaseClient } from "@/lib/supabase/client";
import { ApiError } from "./errors";

export type ReadTripResponse = {
  trip_id: string;
  status: "active" | "archived";
  title: string | null;
  is_locked: boolean;
  text: string;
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
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new ApiError(res.status, text, `readTrip failed: ${res.status}`);
  }

  const json = (await res.json()) as ReadTripResponse;
  // text を null で返さない運用ならここで保険
  return { ...json, text: json.text ?? "" };
}
