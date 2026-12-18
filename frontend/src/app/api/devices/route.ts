import { NextRequest, NextResponse } from "next/server";
import { parseDevice, registerDevice, unregisterDevice } from "@/lib/server/devices";
import { createClient } from "@/lib/supabase/server";

/** 앱이 푸시 토큰을 등록·갱신한다(로그인 필수). */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인 필요" }, { status: 401 });

  const device = parseDevice(await req.json().catch(() => null));
  if (!device) return NextResponse.json({ error: "잘못된 요청입니다" }, { status: 400 });

  const ok = await registerDevice(user.id, device);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "등록하지 못했습니다" }, { status: 500 });
}

/** 로그아웃 직전에 앱이 부른다 — 이 기기로 더 이상 알림이 가지 않게 한다. */
export async function DELETE(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인 필요" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const token = typeof body?.token === "string" ? body.token : "";
  if (!token) return NextResponse.json({ error: "잘못된 요청입니다" }, { status: 400 });

  await unregisterDevice(user.id, token);
  return NextResponse.json({ ok: true });
}
