import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/server/admin-client";
import { activeEnrollmentFilter } from "@/lib/enrollment";
import { NextResponse } from "next/server";

type Ctx = { params: { id: string } };

function parseId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** 로그인 + 시청 권한 검증. 통과 시 user/supabase 반환, 아니면 응답 반환 */
async function authorize(params: { id: string }) {
  const lessonId = parseId(params.id);
  if (lessonId === null) {
    return { res: NextResponse.json({ error: "잘못된 요청입니다" }, { status: 400 }) };
  }
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { res: NextResponse.json({ error: "로그인 필요" }, { status: 401 }) };
  }

  const { data: lesson } = await adminClient
    .from("lessons")
    .select("id, course_id, tier, published")
    .eq("id", lessonId)
    .maybeSingle();
  if (!lesson || !lesson.published) {
    return { res: NextResponse.json({ error: "수업을 찾을 수 없습니다" }, { status: 404 }) };
  }
  const { data: course } = await adminClient
    .from("courses")
    .select("id, tier, published")
    .eq("id", lesson.course_id)
    .maybeSingle();
  if (!course || !course.published) {
    return { res: NextResponse.json({ error: "수업을 찾을 수 없습니다" }, { status: 404 }) };
  }

  let allowed = lesson.tier === "free" || course.tier === "free";
  if (!allowed) {
    const [{ data: enr }, { data: adm }] = await Promise.all([
      adminClient
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("course_id", course.id)
        .eq("status", "active")
        .or(activeEnrollmentFilter())
        .maybeSingle(),
      adminClient.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle(),
    ]);
    allowed = !!enr || !!adm;
  }
  if (!allowed) {
    return { res: NextResponse.json({ error: "권한이 없습니다" }, { status: 403 }) };
  }
  return { supabase, user, lessonId };
}

export async function POST(_req: Request, { params }: Ctx) {
  const a = await authorize(params);
  if ("res" in a) return a.res;
  const { error } = await a.supabase
    .from("lesson_progress")
    .upsert(
      { user_id: a.user.id, lesson_id: a.lessonId },
      { onConflict: "user_id,lesson_id", ignoreDuplicates: true }
    );
  if (error) return NextResponse.json({ error: "저장에 실패했습니다" }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const a = await authorize(params);
  if ("res" in a) return a.res;
  const { error } = await a.supabase
    .from("lesson_progress")
    .delete()
    .eq("user_id", a.user.id)
    .eq("lesson_id", a.lessonId);
  if (error) return NextResponse.json({ error: "저장에 실패했습니다" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
