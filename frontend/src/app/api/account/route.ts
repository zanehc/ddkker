import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { deleteAccount } from "@/lib/server/account-deletion";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "로그인이 필요합니다." }, { status: 401 });
  }

  let body: { confirm?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    // body 없음 -> 아래 confirm 검사에서 400
  }
  if (body.confirm !== "탈퇴") {
    return NextResponse.json({ error: "확인 문구가 올바르지 않습니다." }, { status: 400 });
  }

  try {
    await deleteAccount(user.id);
  } catch (e) {
    console.error("[account] delete failed", e);
    return NextResponse.json(
      { error: "탈퇴 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요." },
      { status: 500 }
    );
  }

  // 세션 쿠키 제거 (사용자가 이미 삭제되어 서버 revoke는 실패할 수 있으므로 local scope)
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // 무시: 쿠키 제거가 목적
  }
  return NextResponse.json({ ok: true });
}
