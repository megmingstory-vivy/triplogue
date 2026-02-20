import React from "react";

type Props = React.HTMLAttributes<HTMLDivElement> & {
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean; // ←追加
};

export default function Card({
  children,
  className = "",
  noPadding = false,
  ...rest
}: Props) {
  return (
    <div
      {...rest}
      className={[
        "relative overflow-hidden rounded-2xl",
        "border border-zinc-200 bg-white",
        "shadow-[0_10px_28px_rgba(0,0,0,0.06)]",
        noPadding ? "" : "p-4",
        className,
      ].join(" ")}
    >
      {children}
    </div>
  );
}
