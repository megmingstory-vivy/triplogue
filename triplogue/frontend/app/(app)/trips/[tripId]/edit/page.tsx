import TripEditClient from "./TripEditClient";

export default async function TripEditPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const { tripId } = await params;

  return <TripEditClient tripId={tripId} />;
}
