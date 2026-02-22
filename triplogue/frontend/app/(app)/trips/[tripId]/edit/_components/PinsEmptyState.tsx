// frontend/app/(app)/trips/[tripId]/edit/_components/PinsEmptyState.tsx
"use client";

import Button from "@/components/ui/button";
import { Plus } from "lucide-react";

export default function PinsEmptyState({
  onAddPhotos,
}: {
  onAddPhotos: () => void;
}) {
  return (
    <div className="mt-2 px-4">
      <div className="mx-auto w-full max-w-[620px] rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
        <div className="text-[14px] font-semibold text-zinc-900">
          まだこの旅は白紙です
        </div>
        <p className="mt-1 text-[13px] leading-5 text-zinc-600">
          最初の写真を追加すると、物語が始まります
        </p>

        <div className="mt-5 flex flex-col items-center">
          <Button
            type="button"
            onClick={onAddPhotos}
            className="w-full rounded-xl"
          >
            <span className="inline-flex items-center gap-2">
              <Plus className="h-4 w-4" />
              写真を追加
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
