import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  const getAllCookies = () => {
    // Nextのバージョン差分に対応
    // 1) getAll がある場合
    // @ts-expect-error -- runtime feature check
    if (typeof cookieStore.getAll === "function") return cookieStore.getAll();

    // 2) entries がある場合
    // @ts-expect-error -- runtime feature check
    if (typeof cookieStore.entries === "function") {
      // @ts-expect-error -- runtime feature check
      return Array.from(cookieStore.entries()).map(([name, value]) => ({
        name,
        value,
      }));
    }

    return [];
  };

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: getAllCookies,
        setAll: () => {},
      },
    }
  );
}
