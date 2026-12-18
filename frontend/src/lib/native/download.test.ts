import { describe, expect, it } from "vitest";
import { resolveDownload } from "./download";

const ORIGIN = "https://www.ddkker.com";
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("resolveDownload — 앱에서 자료 내려받기", () => {
  it("웹뷰의 로그인 상태로 주소를 받아 온다 (시스템 브라우저는 로그인돼 있지 않다)", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const fetchImpl = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return json(200, { url: "https://files.example/abc?sig=1" });
    }) as unknown as typeof fetch;

    const result = await resolveDownload("/api/resources/download/7", ORIGIN, fetchImpl);

    expect(result).toEqual({ ok: true, url: "https://files.example/abc?sig=1" });
    expect(calls[0].url).toBe("https://www.ddkker.com/api/resources/download/7?json=1");
    expect(calls[0].init?.credentials).toBe("same-origin");
  });

  it("권한이 없으면 서버가 준 안내를 돌려준다 (JSON 원문을 화면에 띄우지 않는다)", async () => {
    const fetchImpl = (async () => json(403, { error: "멤버십이 필요합니다" })) as unknown as typeof fetch;
    expect(await resolveDownload("/api/resources/download/7", ORIGIN, fetchImpl)).toEqual({
      ok: false,
      message: "멤버십이 필요합니다",
    });
  });

  it("네트워크 오류나 이상한 응답에는 일반 안내를 준다", async () => {
    const broken = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await resolveDownload("/api/resources/download/7", ORIGIN, broken)).toEqual({
      ok: false,
      message: "파일을 받지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
    });
    const noUrl = (async () => json(200, {})) as unknown as typeof fetch;
    expect((await resolveDownload("/api/resources/download/7", ORIGIN, noUrl)).ok).toBe(false);
  });

  it("https 가 아닌 주소는 열지 않는다", async () => {
    const fetchImpl = (async () => json(200, { url: "javascript:alert(1)" })) as unknown as typeof fetch;
    expect((await resolveDownload("/api/resources/download/7", ORIGIN, fetchImpl)).ok).toBe(false);
  });
});
