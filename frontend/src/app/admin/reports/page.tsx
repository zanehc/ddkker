import { requireAdmin } from "@/lib/server/authz";
import { adminClient } from "@/lib/server/admin-client";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { REPORT_REASONS, TARGET_TABLE, isReportTargetType } from "@/lib/moderation";
import type { Report, ReportTargetType } from "@/types";

export const revalidate = 0;
export const metadata = { title: "신고 관리" };

const TYPE_LABELS: Record<ReportTargetType, string> = {
  post: "게시글",
  comment: "댓글",
  lesson_comment: "수업 댓글",
};

const dateFmt = (s: string) =>
  new Date(s).toLocaleDateString("ko-KR", {
    year: "2-digit",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

/** 숨김 처리: 대상 is_hidden=true + 해당 대상의 열린 신고 전부 resolved */
async function hideTarget(formData: FormData) {
  "use server";
  await requireAdmin();

  const type = formData.get("target_type");
  const targetId = Number(formData.get("target_id"));
  if (!isReportTargetType(type) || !Number.isInteger(targetId) || targetId <= 0) return;

  const { error } = await adminClient
    .from(TARGET_TABLE[type])
    .update({ is_hidden: true })
    .eq("id", targetId);
  if (error) return;

  await adminClient
    .from("reports")
    .update({ status: "resolved", resolved_at: new Date().toISOString() })
    .eq("target_type", type)
    .eq("target_id", targetId)
    .eq("status", "open");

  await adminClient.rpc("log_admin_action", {
    p_action: "report_hidden",
    p_table: TARGET_TABLE[type],
    p_target_id: String(targetId),
    p_meta: {},
  });
  revalidatePath("/admin/reports");
  revalidatePath("/community");
}

/** 기각: 해당 신고만 dismissed */
async function dismissReport(formData: FormData) {
  "use server";
  await requireAdmin();

  const id = Number(formData.get("report_id"));
  if (!Number.isInteger(id) || id <= 0) return;

  const { error } = await adminClient
    .from("reports")
    .update({ status: "dismissed", resolved_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "open");
  if (!error) {
    await adminClient.rpc("log_admin_action", {
      p_action: "report_dismissed",
      p_table: "reports",
      p_target_id: String(id),
      p_meta: {},
    });
    revalidatePath("/admin/reports");
  }
}

type TargetInfo = {
  id: number;
  content: string;
  is_hidden: boolean;
  author: string;
  link: string | null;
};

type TargetRow = {
  id: number;
  title?: string;
  post_id?: number;
  content: string;
  is_hidden: boolean;
  user_id: string | null;
  profiles: { display_name: string | null } | null;
};

async function loadTargets(reports: Report[]): Promise<Map<string, TargetInfo>> {
  const map = new Map<string, TargetInfo>();
  const types: ReportTargetType[] = ["post", "comment", "lesson_comment"];
  for (const t of types) {
    const ids = Array.from(new Set(reports.filter((r) => r.target_type === t).map((r) => r.target_id)));
    if (ids.length === 0) continue;
    const cols =
      t === "post"
        ? "id, title, content, is_hidden, user_id, profiles(display_name)"
        : t === "comment"
        ? "id, post_id, content, is_hidden, user_id, profiles(display_name)"
        : "id, lesson_id, content, is_hidden, user_id, profiles(display_name)";
    const { data } = await adminClient.from(TARGET_TABLE[t]).select(cols).in("id", ids);
    for (const row of (data ?? []) as unknown as TargetRow[]) {
      const text = t === "post" ? `${row.title}\n${row.content}` : String(row.content);
      map.set(`${t}:${row.id}`, {
        id: row.id,
        content: text.length > 300 ? text.slice(0, 300) + "…" : text,
        is_hidden: !!row.is_hidden,
        author: row.user_id === null ? "탈퇴한 회원" : row.profiles?.display_name ?? "익명",
        link: t === "post" ? `/community/${row.id}` : t === "comment" ? `/community/${row.post_id}` : null,
      });
    }
  }
  return map;
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  await requireAdmin();

  const status = searchParams.status === "all" ? "all" : "open";
  let query = adminClient
    .from("reports")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  if (status === "open") query = query.eq("status", "open");

  const { data } = await query;
  const reports = (data ?? []) as Report[];
  const targets = await loadTargets(reports);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
        <h1 className="text-display-md font-serif text-ink">신고 관리</h1>
        <div className="flex gap-2 text-sm">
          <Link
            href="/admin/reports"
            className={status === "open" ? "font-semibold text-primary" : "text-muted"}
          >
            미처리
          </Link>
          <Link
            href="/admin/reports?status=all"
            className={status === "all" ? "font-semibold text-primary" : "text-muted"}
          >
            전체
          </Link>
        </div>
      </div>

      {reports.length === 0 ? (
        <p className="text-muted text-sm py-12 text-center">신고가 없습니다.</p>
      ) : (
        <div className="space-y-4">
          {reports.map((r) => {
            const t = targets.get(`${r.target_type}:${r.target_id}`);
            return (
              <div key={r.id} className="border border-hairline rounded-xl bg-canvas p-5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted mb-3">
                  <span className="font-semibold text-ink">{TYPE_LABELS[r.target_type]} #{r.target_id}</span>
                  <span>· {REPORT_REASONS[r.reason]}</span>
                  <span>· {dateFmt(r.created_at)}</span>
                  <span className="ml-auto px-2 py-0.5 rounded bg-surface-soft">
                    {r.status === "open" ? "미처리" : r.status === "resolved" ? "처리됨" : "기각"}
                  </span>
                </div>

                {r.detail && <p className="text-sm text-body mb-3">신고 내용: {r.detail}</p>}

                <div className="bg-surface-soft rounded-lg p-3 mb-3">
                  {t ? (
                    <>
                      <p className="text-xs text-muted mb-1">
                        작성자: {t.author}
                        {t.is_hidden && " · 숨김 처리됨"}
                        {t.link && (
                          <>
                            {" · "}
                            <Link href={t.link} className="text-primary hover:underline" target="_blank">
                              원문 보기
                            </Link>
                          </>
                        )}
                      </p>
                      <p className="text-sm text-ink whitespace-pre-wrap break-words">{t.content}</p>
                    </>
                  ) : (
                    <p className="text-sm text-muted">대상을 찾을 수 없습니다(삭제됨).</p>
                  )}
                </div>

                {r.status === "open" && (
                  <div className="flex gap-2">
                    <form action={hideTarget}>
                      <input type="hidden" name="target_type" value={r.target_type} />
                      <input type="hidden" name="target_id" value={r.target_id} />
                      <button
                        type="submit"
                        className="min-h-[44px] px-4 rounded-md bg-red-600 text-white text-sm font-semibold"
                      >
                        숨김 처리
                      </button>
                    </form>
                    <form action={dismissReport}>
                      <input type="hidden" name="report_id" value={r.id} />
                      <button
                        type="submit"
                        className="min-h-[44px] px-4 rounded-md border border-hairline text-sm"
                      >
                        기각
                      </button>
                    </form>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
