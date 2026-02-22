// components/ui/Button.tsx
//----- 共通 Buttonデザイン -----//
import React from "react";

type Variant = "primary" | "ghost" | "outline";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
};

export default function Button({
  variant = "primary",
  className = "",
  ...props
}: Props) {
  const base =
    "inline-flex items-center justify-center transition disabled:cursor-not-allowed disabled:opacity-60";

  const styles =
    variant === "primary"
      ? "rounded-full border border-zinc-300 bg-white px-4 py-3 text-[14px] text-zinc-900 hover:bg-zinc-50 hover:shadow-sm active:bg-zinc-100 active:scale-[0.99]"
      : variant === "outline"
        ? "rounded-xl border border-zinc-300 bg-white px-4 py-3 text-[14px] text-zinc-800 hover:bg-zinc-50 active:bg-zinc-100 active:scale-[0.99]"
        : "rounded-xl px-3 py-2 text-[13px] text-zinc-600 hover:bg-zinc-100 hover:text-zinc-800";

  return <button className={[base, styles, className].join(" ")} {...props} />;
}
