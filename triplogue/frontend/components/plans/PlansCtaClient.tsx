// components/plans/PlansCtaClient.tsx
//----- Client CTA -----//
// ・open state
// ・モーダル開閉
// ・confirm処理

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PlansModal from "@/components/plans/PlansModal";
import Button from "@/components/ui/Button";

type Props = {
  ctaLabel: string;
  laterLabel?: string;
  onConfirmedNavigateTo: string; // 今は遷移だけ。将来は決済に差し替え
};

export default function PlansCtaClient({
  ctaLabel,
  laterLabel = "あとで考える",
  onConfirmedNavigateTo,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const onConfirm = () => {
    setOpen(false);
    router.push(onConfirmedNavigateTo);
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>{ctaLabel}</Button>

      <div className="mt-6 text-center">
        <Button variant="ghost" onClick={() => router.back()}>
          {laterLabel}
        </Button>
      </div>

      <PlansModal
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={onConfirm}
      />
    </>
  );
}
