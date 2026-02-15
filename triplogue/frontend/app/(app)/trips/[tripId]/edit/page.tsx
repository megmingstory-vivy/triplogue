// page.tsx（サーバーコンポーネント）
//--- 役割　---//
// ・tripId を受け取る、初期データを取る
// ・TripEditClient に props を渡すだけ

import TripEditClient from "./TripEditClient";

export default async function TripEditPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  return <TripEditClient tripId={tripId} />;
}
