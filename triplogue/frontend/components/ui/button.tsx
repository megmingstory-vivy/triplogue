// components/ui/Button.tsx
//----- 共通 Buttonデザイン -----//
// components/ui/Button.tsx
import React from "react";

type Variant = "primary" | "ghost" | "outline" | "destructive";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
};

export default function Button({
  variant = "primary",
  className = "",
  ...props
}: Props) {
  const base =
    "inline-flex items-center justify-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-60";

  const styles =
    variant === "destructive"
      ? "bg-red-650 text-white px-4 py-3 text-[14px] hover:bg-red-700 active:bg-red-800 active:scale-[0.99] shadow-sm"
      : variant === "primary"
        ? "border border-zinc-300 bg-white px-4 py-3 text-[14px] text-zinc-900 hover:bg-zinc-50 hover:shadow-sm active:bg-zinc-100 active:scale-[0.99]"
        : variant === "outline"
          ? "border border-zinc-300 bg-white px-4 py-3 text-[14px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100 active:scale-[0.99]"
          : "px-3 py-2 text-[13px] text-zinc-600 hover:bg-zinc-100 hover:text-zinc-800";

  return <button className={[base, styles, className].join(" ")} {...props} />;
}
