// lib/api/llm/generate.ts

import { getSupabaseClient } from "@/lib/supabase/client";
import { ApiError } from "./errors";

export type GenerateTripResponse = {
  trip_id: string;
  generated_at: string | null;
  generated_text: string;
};

export async function generateTrip(
  tripId: string,
): Promise<GenerateTripResponse> {
  const supabase = getSupabaseClient();

  if (!supabase) {
    throw new Error("Supabase client is not initialized");
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const token = session?.access_token;
  if (!token) throw new Error("Not authenticated");

  const res = await fetch(`/api/trips/${tripId}/generate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new ApiError(res.status, text, `generateTrip failed: ${res.status}`);
  }

  return res.json();
}
