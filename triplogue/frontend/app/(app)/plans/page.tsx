// app/plans/page.tsx (Server)

import PlansCtaClient from "@/components/plans/PlansCtaClient";

export default function PlansPage() {
  return (
    <div className="min-h-dvh bg-zinc-50 text-zinc-900">
      <main className="mx-auto max-w-[640px] px-6 pt-32 pb-20 text-center">
        <h1 className="text-[20px] leading-[1.8] text-zinc-900">
          旅を、文章として読む。
        </h1>

        <div className="mx-auto mt-12 max-w-[520px] text-[16px] leading-[1.8] text-zinc-600">
          <p>
            数ヶ月後、 数年後、 あの旅を思い出すとき
            <br />
            文章があなたを静かに導く。
          </p>
        </div>

        {/* ここだけ Client */}
        <div className="mx-auto mt-14 max-w-[320px]">
          <PlansCtaClient
            ctaLabel="読む体験を続ける"
            laterLabel="あとで考える"
            onConfirmedNavigateTo="/trips"
          />
        </div>
      </main>
    </div>
  );
}
