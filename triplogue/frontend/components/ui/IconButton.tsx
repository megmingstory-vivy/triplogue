// components/ui/IconButton.tsx
//--- 「IconButton」共通土台 ---//

"use client";

import { LucideIcon } from "lucide-react";
import React from "react";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: LucideIcon;
  size?: number;
  label: string;
};

export default function IconButton({
  icon: Icon,
  size = 18,
  label,
  className = "",
  ...props
}: Props) {
  return (
    <button
      type="button"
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
    </button>
  );
}
