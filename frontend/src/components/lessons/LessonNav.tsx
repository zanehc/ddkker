import Link from "next/link";

interface NavLesson {
  id: number;
  title: string;
}

interface Props {
  courseSlug: string;
  prev: NavLesson | null;
  next: NavLesson | null;
}

const base =
  "flex-1 min-w-0 flex flex-col justify-center min-h-[44px] px-4 py-2 rounded-lg border border-hairline text-sm transition-colors";

export function LessonNav({ courseSlug, prev, next }: Props) {
  return (
    <nav aria-label="레슨 이동" className="flex gap-3 my-8">
      {prev ? (
        <Link
          href={`/courses/${courseSlug}/lessons/${prev.id}`}
          className={`${base} hover:bg-surface-soft`}
        >
          <span className="text-xs text-muted">← 이전 레슨</span>
          <span className="text-ink truncate">{prev.title}</span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
      {next ? (
        <Link
          href={`/courses/${courseSlug}/lessons/${next.id}`}
          className={`${base} text-right items-end hover:bg-surface-soft`}
        >
          <span className="text-xs text-muted">다음 레슨 →</span>
          <span className="text-ink truncate max-w-full">{next.title}</span>
        </Link>
      ) : (
        <span className="flex-1" />
      )}
    </nav>
  );
}
