import Link from "next/link";
import { ChevronRight } from "lucide-react";

type Props = {
  href: string;
  children: React.ReactNode;
  className?: string;
};

export default function SubLink({ href, children, className = "" }: Props) {
  return (
    <Link
      href={href}
      className={[
        "group inline-flex items-center gap-1 text-[13px] text-zinc-500 hover:text-zinc-700",
        className,
      ].join(" ")}
    >
      {children}
      <ChevronRight className="h-4 w-4 text-zinc-400 transition group-hover:text-zinc-600" />
    </Link>
  );
}
