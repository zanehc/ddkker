export function getAdjacentLessons<T extends { id: number; sort_order: number }>(
  lessons: T[],
  currentId: number
): { prev: T | null; next: T | null } {
  const sorted = [...lessons].sort((a, b) => a.sort_order - b.sort_order);
  const i = sorted.findIndex((l) => l.id === currentId);
  if (i === -1) return { prev: null, next: null };
  return { prev: sorted[i - 1] ?? null, next: sorted[i + 1] ?? null };
}

export function progressPercent(total: number, completed: number): number {
  if (!total || total <= 0) return 0;
  return Math.round((Math.min(completed, total) / total) * 100);
}

/** 첫 미완료 레슨(sort_order 순). 전부 완료거나 시작 전이면 첫 레슨. */
export function pickContinueLesson<T extends { id: number; sort_order: number }>(
  lessons: T[],
  completedIds: Set<number>
): T | null {
  const sorted = [...lessons].sort((a, b) => a.sort_order - b.sort_order);
  if (sorted.length === 0) return null;
  return sorted.find((l) => !completedIds.has(l.id)) ?? sorted[0];
}
