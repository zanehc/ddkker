"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/** 마이페이지: 내가 차단한 사용자와 차단 해제. 차단한 사람이 없으면 아무것도 그리지 않는다. */
export function BlockedUsers({ users }: { users: { id: string; name: string }[] }) {
  const router = useRouter();
  const [list, setList] = useState(users);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (list.length === 0) return null;

  async function unblock(id: string) {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch(`/api/blocks?userId=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setList((cur) => cur.filter((u) => u.id !== id));
      router.refresh();
    } catch {
      setError("차단을 해제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="bg-canvas border border-hairline rounded-xl p-5" aria-labelledby="blocked-users-title">
      <h3 id="blocked-users-title" className="text-title-sm font-semibold text-ink mb-1">
        차단한 사용자
      </h3>
      <p className="text-xs text-muted mb-3">차단한 사용자의 글과 댓글은 보이지 않습니다.</p>
      {error && (
        <p role="alert" className="mb-2 text-sm text-red-600">
          {error}
        </p>
      )}
      <ul className="divide-y divide-hairline">
        {list.map((u) => (
          <li key={u.id} className="flex items-center justify-between gap-3 py-1">
            <span className="text-sm text-ink truncate">{u.name}</span>
            <button
              type="button"
              onClick={() => unblock(u.id)}
              disabled={busy === u.id}
              className="inline-flex items-center min-h-[44px] pl-3 text-xs text-primary hover:underline disabled:text-muted"
            >
              {busy === u.id ? "해제 중…" : "차단 해제"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
