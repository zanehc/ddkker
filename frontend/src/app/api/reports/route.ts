import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/server/admin-client";
import { reportRatelimit, checkRateLimit } from "@/lib/ratelimit";
import { isReportReason, isReportTargetType, TARGET_TABLE } from "@/lib/moderation";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, reportRatelimit);
  if (limited) return limited;

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인 필요" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const { targetType, targetId, reason, detail } = body ?? {};
  const id = Number(targetId);

  if (!isReportTargetType(targetType) || !Number.isInteger(id) || id <= 0 || !isReportReason(reason)) {
    return NextResponse.json({ error: "잘못된 요청입니다" }, { status: 400 });
  }
  const detailText = typeof detail === "string" ? detail.trim().slice(0, 1000) : "";

  // 존재하지 않는 대상 신고 방지
  const { data: target } = await adminClient
    .from(TARGET_TABLE[targetType])
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!target) return NextResponse.json({ error: "대상을 찾을 수 없습니다" }, { status: 404 });

  const { error } = await supabase.from("reports").insert({
    reporter_id: user.id,
    target_type: targetType,
    target_id: id,
    reason,
    detail: detailText || null,
  });

  if (error) {
    if (error.code === "23505") return NextResponse.json({ duplicate: true }, { status: 200 });
    return NextResponse.json({ error: "신고 접수에 실패했습니다" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
