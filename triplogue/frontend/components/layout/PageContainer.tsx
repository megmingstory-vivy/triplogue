type Props = {
  children: React.ReactNode;
  className?: string;
};

export default function PageContainer({ children, className = "" }: Props) {
  return (
    <main
      className={[
        "mx-auto min-h-dvh max-w-[680px] px-4 pb-10 lg:px-6",
        className,
      ].join(" ")}
    >
      {children}
    </main>
  );
}
