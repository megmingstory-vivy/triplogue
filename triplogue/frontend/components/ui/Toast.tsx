"use client";

import { useEffect, useState } from "react";

type Props = {
  message: string;
  visible: boolean;
  onClose: () => void;
  duration?: number;
};

export default function Toast({
  message,
  visible,
  onClose,
  duration = 2000,
}: Props) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!visible) return;

    const id = requestAnimationFrame(() => {
      setMounted(true);
    });

    return () => cancelAnimationFrame(id);
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const t = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(t);
  }, [visible, duration, onClose]);

  useEffect(() => {
    if (visible) return;
    const t = window.setTimeout(() => setMounted(false), 220);
    return () => window.clearTimeout(t);
  }, [visible]);

  if (!mounted) return null;

  return (
    <div className="pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+18px)] left-1/2 z-[300] -translate-x-1/2 px-4">
      <div
        className={[
          "pointer-events-auto",
          "w-fit max-w-[92vw]",
          "rounded-xl",
          "bg-white/92",
          "px-5 py-3",
          "text-center text-[13px] font-medium tracking-[0.01em] text-zinc-700",
          "shadow-[0_6px_18px_rgba(0,0,0,0.08)]",
          "transition-all duration-200 ease-out",
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1",
        ].join(" ")}
        role="status"
        aria-live="polite"
        onClick={onClose}
      >
        {message}
      </div>
    </div>
  );
}
