"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";

type Options = {
  key: string; // 例: "pinId"
  replace?: boolean; // close時のデフォルト挙動
};

export function useModalQueryParam({ key, replace = true }: Options) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const value = useMemo(() => searchParams.get(key), [searchParams, key]);

  const open = useCallback(
    (nextValue: string) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set(key, nextValue);
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname, searchParams, key],
  );

  const close = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete(key);
    const qs = params.toString();
    const url = qs ? `${pathname}?${qs}` : pathname;

    if (replace) router.replace(url, { scroll: false });
    else router.push(url, { scroll: false });
  }, [router, pathname, searchParams, key, replace]);

  const set = useCallback(
    (nextValue: string | null) => {
      if (nextValue == null) {
        close();
        return;
      }
      open(nextValue);
    },
    [open, close],
  );

  return { value, open, close, set };
}
