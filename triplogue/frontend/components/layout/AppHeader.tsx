// frontend/components/layout/AppHeader.tsx

"use client";

import { Menu } from "lucide-react";
import Link from "next/link";

type Props = {
  title: string;
  onMenuClick?: () => void;
  showBrand?: boolean;
};

export default function AppHeader({
  title,
  onMenuClick,
  showBrand = true,
}: Props) {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/70 backdrop-blur h-[calc(70px+env(safe-area-inset-top))]">
      <div className="flex h-full items-end px-4">
        <div className="flex h-14 w-full items-center gap-3">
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
            <div className="h-9 w-9" aria-hidden="true" />
          )}

          {/* Brand + Title */}
          <div className="min-w-0 flex-1">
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
                    <span className="mx-1 select-none text-zinc-300 opacity-60">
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

          {/* 右側に何か置く将来用） */}
          {/* <div className="h-9 w-9" /> */}
        </div>
      </div>
    </header>
  );
}
