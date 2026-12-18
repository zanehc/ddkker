import { describe, expect, it } from "vitest";
import { kakaoConfigured } from "./kakao";

describe("kakaoConfigured", () => {
  it("키와 시크릿이 모두 있어야 카카오 로그인을 보여 준다", () => {
    expect(kakaoConfigured({ KAKAO_CLIENT_ID: "id", KAKAO_CLIENT_SECRET: "secret" })).toBe(true);
  });
  it("하나라도 없으면 숨긴다 (눌러도 동작하지 않는 버튼을 보이지 않는다)", () => {
    expect(kakaoConfigured({})).toBe(false);
    expect(kakaoConfigured({ KAKAO_CLIENT_ID: "id" })).toBe(false);
    expect(kakaoConfigured({ KAKAO_CLIENT_ID: " ", KAKAO_CLIENT_SECRET: "secret" })).toBe(false);
  });
});
