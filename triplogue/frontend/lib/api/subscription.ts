import { getSupabaseClient } from "@/lib/supabase/client";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;

function requireApiBase(): string {
  if (!API_BASE) throw new Error("NEXT_PUBLIC_API_BASE_URL is not set");
  return API_BASE;
}

async function getAccessToken(): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error("Supabase client not available");

  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);

  const token = data.session?.access_token;
  if (!token) throw new Error("Not logged in");
  return token;
}

export async function startCheckout(): Promise<void> {
  const token = await getAccessToken();

  const res = await fetch(`${requireApiBase()}/api/subscription/checkout`, {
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

export type StatusResponse = {
  subscription_is_active: boolean;
  status?: string | null;
  current_period_end?: string | null;
  cancel_at_period_end?: boolean | null;
};

// ✅ 追加：サブスク状態を取得（successページやロック判定で使う）
export async function fetchSubscriptionStatus(): Promise<StatusResponse> {
  const token = await getAccessToken();

  const res = await fetch(`${requireApiBase()}/api/subscription/status`, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`status failed: ${res.status} ${text}`);
  }

  return res.json();
}