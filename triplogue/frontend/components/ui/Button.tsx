// components/ui/Button.tsx
//----- 共通 Buttonデザイン -----//

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost";
};

export default function Button({
  variant = "primary",
  className = "",
  ...props
}: Props) {
  const base =
    "rounded-full px-4 py-3 text-[14px] transition disabled:cursor-not-allowed disabled:opacity-60";
  const styles =
    variant === "primary"
      ? "w-full border border-zinc-300 bg-zinc-50 text-zinc-800 hover:bg-zinc-100 active:bg-zinc-200"
      : "text-[13px] text-zinc-500 hover:text-zinc-700";

  return <button className={[base, styles, className].join(" ")} {...props} />;
}
