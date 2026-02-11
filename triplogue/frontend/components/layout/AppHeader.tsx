type Props = {
  title: string;
  onMenuClick?: () => void; // ボタンが押されたときに実行する関数を、外からもらう
};

// propsの中から title と onMenuClick だけ取り出して使う
export default function AppHeader({ title, onMenuClick }: Props) {
  return (
    <header className="h-14 px-4 flex items-center border-b bg-white sticky top-0 z-10">
      <button
        type="button"
        className="mr-4"
        onClick={onMenuClick} // クリックされたら実行してね
        aria-label="メニュー" // アクセシビリティ対応
      >
        ☰
      </button>

      <h1 className="text-base font-semibold">{title}</h1>
    </header>
  );
}
