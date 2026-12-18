import { createClient } from "@/lib/supabase/server";
import { reportRatelimit, checkRateLimit } from "@/lib/ratelimit";
import { NextRequest, NextResponse } from "next/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, reportRatelimit);
  if (limited) return limited;

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인 필요" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const userId = body?.userId;
  if (typeof userId !== "string" || !UUID_RE.test(userId)) {
    return NextResponse.json({ error: "잘못된 요청입니다" }, { status: 400 });
  }
  if (userId === user.id) {
    return NextResponse.json({ error: "본인은 차단할 수 없습니다" }, { status: 400 });
  }

  const { error } = await supabase
    .from("user_blocks")
    .insert({ blocker_id: user.id, blocked_id: userId });
  if (error && error.code !== "23505") {
    return NextResponse.json({ error: "차단에 실패했습니다" }, { status: 500 });
  }
  return NextResponse.json({ ok: true }, { status: error ? 200 : 201 });
}

export async function DELETE(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인 필요" }, { status: 401 });

  const userId = new URL(req.url).searchParams.get("userId");
  if (!userId || !UUID_RE.test(userId)) {
    return NextResponse.json({ error: "잘못된 요청입니다" }, { status: 400 });
  }
  const { error } = await supabase
    .from("user_blocks")
    .delete()
    .eq("blocker_id", user.id)
    .eq("blocked_id", userId);
  if (error) return NextResponse.json({ error: "차단 해제에 실패했습니다" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
