import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

type CookieLike = { name: string; value: string };

// Next のバージョン差分を吸収するため、必要な形だけを定義
type CookieStoreCompat = {
  getAll?: () => CookieLike[];
  entries?: () => IterableIterator<[string, string]>;
};

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  const compat = cookieStore as unknown as CookieStoreCompat;

  const getAllCookies = (): CookieLike[] => {
    // 1) getAll がある場合
    if (typeof compat.getAll === "function") return compat.getAll();

    // 2) entries がある場合
    if (typeof compat.entries === "function") {
      return Array.from(compat.entries()).map(([name, value]) => ({ name, value }));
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
