//--- 役割 ---//
// ・URLから tripId を受け取る
// ・それを UI に渡すだけ
// ・余計なロジックは書かない

import ReadTripPage from "./ReadTripPage";

export default async function Page({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;
  return <ReadTripPage tripId={tripId} />;
}
