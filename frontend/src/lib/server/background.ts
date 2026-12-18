import "server-only";

/**
 * 응답을 붙잡지 않고 뒤에서 마저 할 일(알림 발송 등)을 맡긴다.
 *
 * 서버리스 함수는 응답을 보내면 멈출 수 있으므로, Vercel 에서는 waitUntil 로 '이 일이 끝날 때까지
 * 살려 두라'고 알린다. Vercel 밖(로컬·테스트)에서는 프로세스가 계속 살아 있으니 그냥 둔다.
 * 맡긴 일이 실패해도 예외가 새지 않는다(원래 요청은 이미 성공했다).
 */

type WaitUntilContext = { waitUntil?: (p: Promise<unknown>) => void } | null | undefined;

/** Vercel 이 실행 중인 요청에 붙여 두는 컨텍스트(@vercel/functions 의 waitUntil 이 쓰는 것과 같다). */
function vercelContext(): WaitUntilContext {
  const holder = (globalThis as Record<symbol, unknown>)[Symbol.for("@vercel/request-context")] as
    | { get?: () => WaitUntilContext }
    | undefined;
  return holder?.get?.() ?? null;
}

export function background(work: Promise<unknown>, ctx: WaitUntilContext = vercelContext()): void {
  const safe = work.then(
    () => undefined,
    (e) => {
      console.error("[background] 실패:", e);
    }
  );
  ctx?.waitUntil?.(safe);
}
