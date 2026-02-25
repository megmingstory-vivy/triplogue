import { getSupabaseClient } from "@/lib/supabase/client";

async function getAccessToken(): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase client not available");

  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);

  const token = data.session?.access_token;
  if (!token) throw new Error("Not logged in");
  return token;
}

export type StatusResponse = {
  subscription_is_active: boolean;
  status?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean | null;
};

export async function startCheckout(): Promise<void> {
  const token = await getAccessToken();

  const res = await fetch("/api/subscription/checkout", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`checkout failed: ${res.status} ${text}`);
  }

  const data = await res.json();
  const url: string | undefined = data.checkout_url;

  if (!url) throw new Error("checkout_url not returned");

  window.location.href = url;
}

export async function fetchSubscriptionStatus(): Promise<StatusResponse> {
  const token = await getAccessToken();

  const res = await fetch("/api/subscription/status", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`status failed: ${res.status} ${text}`);
  }

  return res.json();
}
