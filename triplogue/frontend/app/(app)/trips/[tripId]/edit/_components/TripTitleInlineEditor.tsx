"use client";

import { getSupabaseClient } from "@/lib/supabase/client";
import { PencilLine } from "lucide-react";
import { useEffect, useState } from "react";

type Props = {
  tripId: string;
  title: string | null;
  onSaved: (nextTitle: string | null) => void;
  showToast: (message: string) => void;
};

export default function TripTitleInlineEditor({
  tripId,
  title,
  onSaved,
  showToast,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title ?? "");
  const [saving, setSaving] = useState(false);

  // titleが外から更新されたら、編集中でない時だけdraftを追従
  useEffect(() => {
    if (!editing) setDraft(title ?? "");
  }, [title, editing]);

  const enterEdit = () => {
    setDraft(title ?? "");
    setEditing(true);
  };

  const cancel = () => {
    setDraft(title ?? "");
    setEditing(false);
  };

  const save = async () => {
    const next = draft.trim();
    const prev = (title ?? "").trim();

    // 変更なしなら閉じる
    if (next === prev) {
      setEditing(false);
      return;
    }

    // 空は「未設定に戻す」扱い（API叩かずに閉じる）
    if (!next) {
      onSaved(null);
      setEditing(false);
      showToast("タイトルを未設定に戻しました");
      return;
    }

    setSaving(true);
    try {
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error("supabase_not_initialized");

      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const token = data.session?.access_token;
      if (!token) throw new Error("missing_access_token");

      const res = await fetch(`/api/trips/${tripId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ title: next }),
      });

      const text = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);

      onSaved(next);
      setEditing(false);
      showToast("旅タイトルを更新しました");
    } catch (e) {
      console.error(e);
      showToast("タイトル更新に失敗しました");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full">
      {!editing ? (
        <div className="flex items-center gap-2">
          <h1
            className={[
              "text-[18px] font-semibold leading-tight",
              title?.trim() ? "text-zinc-900" : "text-zinc-400",
            ].join(" ")}
          >
            {title?.trim() ? title : "旅のタイトル"}
          </h1>

          <button
            type="button"
            onClick={enterEdit}
            className="inline-flex h-8 w-5 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
            aria-label="旅タイトルを編集"
            title="旅タイトルを編集"
          >
            <PencilLine size={16} strokeWidth={2} />
          </button>
        </div>
      ) : (
        <div className="w-full">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[16px] text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-zinc-300"
            placeholder="旅のタイトル"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
              if (e.key === "Escape") cancel();
            }}
          />

          <div className="mt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={cancel}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-[13px] text-zinc-700 hover:bg-zinc-50"
            >
              キャンセル
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={save}
              className="rounded-xl bg-zinc-900 px-3 py-2 text-[13px] font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              保存
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
