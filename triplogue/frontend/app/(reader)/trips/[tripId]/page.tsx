//--- 役割 ---//
// ・URLから tripId を受け取る
// ・それを UI に渡すだけ
// ・余計なロジックは書かない

import ReadTripPage from "./ReadTripPage";

export default function Page({ params }: { params: { tripId: string } }) {
  return <ReadTripPage tripId={params.tripId} />;
}
