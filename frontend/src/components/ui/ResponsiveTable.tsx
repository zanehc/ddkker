import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type ResponsiveTableColumn = {
  key: string;
  label: string;
  /** 카드(모바일)에서 제목으로 쓰는 열. 하나만 지정. */
  primary?: boolean;
  /** 표(md 이상) 정렬 */
  align?: "left" | "right" | "center";
};

export type ResponsiveTableRow = {
  /** React key */
  id: string | number;
  /** column.key → 렌더할 셀 내용 */
  cells: Record<string, ReactNode>;
};

type Props = {
  columns: ResponsiveTableColumn[];
  rows: ResponsiveTableRow[];
  emptyMessage?: string;
  className?: string;
};

const ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const;

/**
 * md 이상: <table>, md 미만: 행마다 카드(라벨-값 목록)로 보여 주는 서버 호환 표.
 * 훅을 쓰지 않으며 hidden/md:block 패턴으로만 전환한다.
 */
export function ResponsiveTable({ columns, rows, emptyMessage, className }: Props) {
  if (rows.length === 0 && emptyMessage) {
    return <p className="text-muted text-sm py-6 text-center">{emptyMessage}</p>;
  }
  const primary = columns.find((c) => c.primary) ?? columns[0];
  const rest = columns.filter((c) => c !== primary);

  return (
    <div className={className}>
      {/* md 이상: 표 */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs text-muted">
              {columns.map((c) => (
                <th key={c.key} className={cn("py-2 pr-4 font-medium", ALIGN[c.align ?? "left"])}>
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline-soft">
            {rows.map((row) => (
              <tr key={row.id}>
                {columns.map((c) => (
                  <td key={c.key} className={cn("py-3 pr-4", ALIGN[c.align ?? "left"])}>
                    {row.cells[c.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* md 미만: 카드 */}
      <ul className="md:hidden space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="rounded-lg border border-hairline bg-canvas p-4">
            <div className="font-medium text-ink break-words mb-2">{row.cells[primary.key]}</div>
            <dl className="space-y-1.5 text-sm">
              {rest.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-4">
                  <dt className="text-muted shrink-0">{c.label}</dt>
                  <dd className="text-ink text-right min-w-0 break-words">{row.cells[c.key]}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
