// <CloseButton onClick={onClose}  label="close"/>

"use client";

import { X } from "lucide-react";
import React from "react";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: number;
  label?: string;
};

export default function CloseButton({
  size = 18,
  label = "Close",
  className = "",
  ...props
}: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      className={[
        "rounded-md p-2 text-zinc-500",
        "hover:bg-zinc-100 hover:text-zinc-800",
        "transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-300",
        className,
      ].join(" ")}
      {...props}
    >
      <X size={size} />
    </button>
  );
}
