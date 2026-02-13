"use client";

type Props = {
  title: string;
  onMenuClick?: () => void;
};

export default function AppHeader({ title, onMenuClick }: Props) {
  return (
    <header className="h-14 px-4 flex items-center border-b bg-white sticky top-0 z-10">
      <button
        type="button"
        className="mr-4"
        onClick={onMenuClick}
        aria-label="メニュー"
      >
        ☰
      </button>

      <h1 className="text-base font-semibold">{title}</h1>
    </header>
  );
}
