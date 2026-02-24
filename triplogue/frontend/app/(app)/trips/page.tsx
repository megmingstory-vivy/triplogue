import { Suspense } from "react";
import TripsClient from "./TripsClient";

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TripsClient />
    </Suspense>
  );
}
