"use client";

import { useRef, useState } from "react";

interface Props {
  lessonId: number;
  videoUrl: string | null;
  loggedIn: boolean;
  initialCompleted: boolean;
}

export function LessonPlayer({ lessonId, videoUrl, loggedIn, initialCompleted }: Props) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoSent = useRef(false);
  const url = `/api/lessons/${lessonId}/progress`;

  async function toggle() {
    if (busy) return;
    const next = !completed;
    setCompleted(next); // 낙관적 반영
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, { method: next ? "POST" : "DELETE" });
      if (!res.ok) throw new Error("fail");
    } catch {
      setCompleted(!next); // 롤백
      setError("저장에 실패했습니다. 잠시 후 다시 시도해주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function onEnded() {
    if (!loggedIn || completed || autoSent.current) return;
    autoSent.current = true;
    setCompleted(true);
    try {
      const res = await fetch(url, { method: "POST" });
      if (!res.ok) throw new Error("fail");
    } catch {
      setCompleted(false);
      autoSent.current = false;
    }
  }

  return (
    <>
      <div className="aspect-video w-full rounded-xl overflow-hidden bg-ink/90 mb-4 flex items-center justify-center">
        {videoUrl ? (
          // eslint-disable-next-line jsx-a11y/media-has-caption
          <video
            controls
            controlsList="nodownload"
            className="w-full h-full"
            src={videoUrl}
            onEnded={onEnded}
          />
        ) : (
          <div className="text-center text-white/70">
            <div className="text-2xl mb-2">🎬</div>
            <p className="text-sm">영상 준비중입니다.</p>
          </div>
        )}
      </div>
      {loggedIn && (
        <div className="mb-8">
          <button
            type="button"
            onClick={toggle}
            disabled={busy}
            aria-pressed={completed}
            className={`inline-flex items-center justify-center min-h-[44px] px-4 rounded-md text-sm font-semibold border transition-colors disabled:opacity-60 ${
              completed
                ? "bg-success text-white border-success"
                : "bg-canvas text-ink border-hairline hover:bg-surface-soft"
            }`}
          >
            {completed ? "✓ 완료됨" : "완료로 표시"}
          </button>
          {error && (
            <p role="alert" className="text-xs text-red-600 mt-2">
              {error}
            </p>
          )}
        </div>
      )}
    </>
  );
}
