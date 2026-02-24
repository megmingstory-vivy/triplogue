"use client";

import { Menu } from "lucide-react";
import Link from "next/link";

type Props = {
  title: string;
  onMenuClick?: () => void;
  showBrand?: boolean; // Triplogueリンクを出すか（デフォルトtrue）
};

export default function AppHeader({
  title,
  onMenuClick,
  showBrand = true,
}: Props) {
  return (
    <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/70 backdrop-blur">
      <div className="pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-[680px] items-center gap-3 px-4 lg:px-6">
          {/* Menu */}
          {onMenuClick ? (
            <button
              type="button"
              onClick={onMenuClick}
              aria-label="メニュー"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 active:scale-[0.98]"
            >
              <Menu className="h-5 w-5" />
            </button>
          ) : (
            // メニューが無いページでもタイトル位置がズレないように空枠
            <div className="h-9 w-9" aria-hidden="true" />
          )}

          {/* Brand + Title */}
          <div className="min-w-0">
            {showBrand ? (
              <div className="flex items-baseline gap-1">
                <Link
                  href="/"
                  className="text-[17px] text-[#4A443B] font-jenson font-light tracking-[0.03em]"
                >
                  Triplogue
                </Link>

                {title && (
                  <>
                    <span className="mx-1 text-zinc-300 opacity-60 select-none">
                      ｜
                    </span>
                    <h1 className="truncate text-[15px] font-semibold text-zinc-900">
                      {title}
                    </h1>
                  </>
                )}
              </div>
            ) : (
              title && (
                <h1 className="truncate text-[15px] font-semibold text-zinc-900">
                  {title}
                </h1>
              )
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
