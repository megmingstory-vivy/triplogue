import Link from "next/link";
import Card from "./Card";

type Props = {
  href: string;
  children: React.ReactNode;
  className?: string;
};

export default function CardLink({ href, children, className = "" }: Props) {
  return (
    <Link href={href} className="block">
      <Card
        className={["group transition hover:shadow-md", className].join(" ")}
      >
        {children}
      </Card>
    </Link>
  );
}
