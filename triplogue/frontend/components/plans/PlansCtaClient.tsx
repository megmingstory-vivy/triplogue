// components/plans/PlansCtaClient.tsx
//----- Client CTA -----//
// ・open state
// ・モーダル開閉
// ・confirm処理（Stripe Checkoutへ）

"use client";

import PlansModal from "@/components/plans/PlansModal";
import Button from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useState } from "react";

// Checkout開始関数をimport
import { startCheckout } from "@/lib/api/subscription";

type Props = {
  ctaLabel: string;
  laterLabel?: string;
  onConfirmedNavigateTo: string; // 互換のため残す（今は使わない）
};

export default function PlansCtaClient({
  ctaLabel,
  laterLabel = "あとで考える",
  onConfirmedNavigateTo,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // 二重送信防止 & エラー表示
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Confirm押下時は Stripe Checkoutへ遷移する
  const onConfirm = async () => {
    setError(null);
    setOpen(false);

    if (loading) return;
    setLoading(true);

    try {
      await startCheckout();
      // 成功すると Stripe に遷移するので基本ここには戻らない
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "決済ページへの移動に失敗しました";

      setError(message);
      setLoading(false);
    }
  };

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        disabled={loading}
        className="w-full"
      >
        {loading ? "準備中..." : ctaLabel}
      </Button>

      <div className="mt-3 text-center">
        <Button
          variant="ghost"
          onClick={() => router.back()}
          disabled={loading}
        >
          {laterLabel}
        </Button>
      </div>

      {/* エラー表示 */}
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

      <PlansModal
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onConfirm} // ← ここがStripeに繋がる
      />
    </>
  );
}
