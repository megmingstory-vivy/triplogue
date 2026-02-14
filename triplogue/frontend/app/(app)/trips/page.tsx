import Link from "next/link";

const trips = [
  { id: 1, title: "鎌倉旅行", status: "読める" },
  { id: 2, title: "ヨーロッパ旅行", status: "文章化待ち" },
  { id: 3, title: "小樽散歩", status: "進行中" },
];

function statusLabel(status: string) {
  switch (status) {
    case "readable":
      return { text: "読める", style: "bg-green-100 text-green-700" };
    case "waiting":
      return { text: "文章化待ち", style: "bg-yellow-100 text-yellow-700" };
    case "active":
      return { text: "進行中", style: "bg-blue-100 text-blue-700" };
    default:
      return { text: status, style: "bg-gray-100 text-gray-700" };
  }
}

export default function TripsPage() {
  return (
    <div className="p-4 space-y-6 bg-zinc-50">
      <header>
        <h2 className="text-lg font-semibold">旅一覧</h2>
        <p className="text-sm text-gray-500">これまでの旅の記録</p>
      </header>

      <div className="space-y-3">
        {trips.map((trip) => {
          const status = statusLabel(trip.status);

          return (
            <Link
              key={trip.id}
              href={`/trips/${trip.id}`}
              className="block rounded-2xl border bg-white p-4 transition hover:bg-gray-50"
            >
              <div className="flex items-center justify-between">
                <div className="text-base font-semibold">{trip.title}</div>

                <span
                  className={`text-xs px-2 py-1 rounded-full ${status.style}`}
                >
                  {status.text}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
