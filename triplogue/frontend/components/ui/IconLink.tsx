//--- Link専用 ---//

"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import React from "react";

type Props = React.ComponentProps<typeof Link> & {
  icon: LucideIcon;
  size?: number;
  label: string;
  className?: string;
};

export default function IconLink({
  icon: Icon,
  size = 18,
  label,
  className = "",
  ...props
}: Props) {
  return (
    <Link
      aria-label={label}
      className={[
        "inline-flex items-center justify-center",
        "rounded-md p-2",
        "text-zinc-500",
        "hover:bg-zinc-100 hover:text-zinc-800",
        "transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300",
        className,
      ].join(" ")}
      {...props}
    >
      <Icon size={size} />
    </Link>
  );
}
