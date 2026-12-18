import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/server/authz";
import { adminClient } from "@/lib/server/admin-client";
import { safeNext } from "@/lib/auth/redirect";
import { pushConfigured, sendPush } from "@/lib/server/push";

export const revalidate = 0;
// 전체 발송은 기기 수만큼 걸린다 — 기본 제한(10~15초)에 잘리지 않게.
export const maxDuration = 60;
export const metadata = { title: "푸시 알림" };

/** 앱을 설치하고 알림을 허용한 모든 기기에 공지를 보낸다. */
async function broadcast(formData: FormData) {
  "use server";
  await requireAdmin();

  const title = String(formData.get("title") ?? "").trim().slice(0, 100);
  const body = String(formData.get("body") ?? "").trim().slice(0, 240);
  const path = safeNext(String(formData.get("path") ?? "").trim() || "/");
  if (!title || !body) redirect("/admin/push?error=empty");

  const result = await sendPush("all", { title, body, path });
  await adminClient.rpc("log_admin_action", {
    p_action: "push_broadcast",
    p_table: "device_tokens",
    p_target_id: "all",
    p_meta: { title, path, ...result },
  });
  redirect(`/admin/push?sent=${result.sent}&failed=${result.failed}`);
}

export default async function AdminPushPage({
  searchParams,
}: {
  searchParams: { sent?: string; failed?: string; error?: string };
}) {
  await requireAdmin();

  const { count } = await adminClient.from("device_tokens").select("id", { count: "exact", head: true });
  const configured = pushConfigured();
  const input =
    "w-full rounded-md border border-hairline bg-canvas px-3 py-2.5 text-base text-ink placeholder:text-muted-soft focus:outline-none focus:border-primary";

  return (
    <div className="max-w-xl">
      <h1 className="text-display-sm font-bold text-ink mb-2">푸시 알림</h1>
      <p className="text-sm text-muted mb-6">
        앱을 설치하고 알림을 허용한 기기 <strong className="text-ink">{count ?? 0}대</strong>에 공지를 보냅니다.
        잠금 화면에 그대로 보이므로 개인정보나 결제 금액은 적지 마세요.
      </p>

      {!configured && (
        <p role="alert" className="mb-4 rounded-md border border-hairline bg-surface-soft px-4 py-3 text-sm text-ink">
          아직 발송 설정이 없습니다. Vercel 환경변수(<code>GCP_*</code> 또는 <code>FCM_SERVICE_ACCOUNT_JSON</code>)를 넣으면 보낼 수 있습니다.
        </p>
      )}
      {searchParams.error === "empty" && (
        <p role="alert" className="mb-4 text-sm text-red-600">제목과 내용을 모두 입력해 주세요.</p>
      )}
      {searchParams.sent !== undefined && (
        <p role="status" className="mb-4 rounded-md border border-hairline bg-surface-soft px-4 py-3 text-sm text-ink">
          보냈습니다 — 성공 {Number(searchParams.sent) || 0}건, 실패 {Number(searchParams.failed) || 0}건.
          실패는 앱을 지웠거나 알림을 끈 기기입니다.
        </p>
      )}

      <form action={broadcast} className="flex flex-col gap-4 rounded-lg border border-hairline bg-surface-card p-5">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">제목</span>
          <input name="title" required maxLength={100} placeholder="새 강의가 열렸습니다" className={input} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">내용</span>
          <textarea name="body" required maxLength={240} rows={3} placeholder="알림에 보일 한두 문장" className={input} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-ink">눌렀을 때 열 화면</span>
          <input name="path" defaultValue="/" placeholder="/courses" className={input} />
          <span className="text-xs text-muted">사이트 안 경로만 적습니다. 예: /courses, /community/12</span>
        </label>
        <button
          type="submit"
          disabled={!configured}
          className="h-12 rounded-md bg-primary text-on-primary font-semibold text-sm hover:bg-primary-active disabled:bg-primary-disabled disabled:text-muted transition-colors"
        >
          모든 기기에 보내기
        </button>
      </form>
    </div>
  );
}
