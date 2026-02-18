import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

type CookieToSet = {
  name: string;
  value: string;
  options?: Parameters<ReturnType<typeof cookies>["set"]>[2];
};

export async function createSupabaseServerClient() {
  // Next.js のバージョン差で cookies() が sync/async どちらでも動くようにする
  const cookieStore = await Promise.resolve(cookies());

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),

        // ★ここが重要：Supabase が更新した cookie を保存する
        setAll: (cookiesToSet: CookieToSet[]) => {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Server Component など「cookie を書けない場面」では例外になることがある。
            // cookie更新は middleware が担当するので、ここでは握りつぶしてOK。
          }
        },
      },
    }
  );
}
