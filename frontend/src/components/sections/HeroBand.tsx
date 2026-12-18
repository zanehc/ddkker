import { CodeWindow } from "@/components/ui/CodeWindow";
import { Button } from "@/components/ui/Button";

export function HeroBand({ isApp = false }: { isApp?: boolean }) {
  return (
    <section className="bg-canvas py-20 md:py-28 overflow-hidden">
      <div className="max-w-[1200px] mx-auto px-6">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          {/* 좌측: 헤드라인 */}
          <div>
            <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3 py-1 rounded-pill text-xs font-semibold uppercase tracking-wide mb-6">
              <span className="text-primary font-mono">▌</span>
              바이브코딩 강의 플랫폼
            </div>
            <h1 className="text-display-lg md:text-display-xl font-bold text-ink leading-tight mb-6">
              AI와 대화만으로
              <br />
              <span className="text-primary">SaaS를 만든다</span>
            </h1>
            <p className="text-body text-lg leading-relaxed mb-8 max-w-[480px]">
              Claude Code, Codex, Supabase로 코드 없이 프로덕트를 출시하는 법.
              실제 사이트를 직접 만들며 배우는 실전 강의입니다.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Button href="/courses" variant="primary" size="lg">
                무료 강의 시작하기
              </Button>
              {!isApp && (
                <Button href="/premium" variant="secondary" size="lg">
                  프리미엄 강의 보기
                </Button>
              )}
            </div>
          </div>

          {/* 우측: 코드 창 */}
          <div className="hidden md:block">
            <CodeWindow title="claude — ddkker">
              {`$ claude -p "로그인 페이지 만들어줘"

✓ Supabase Auth 설정 완료
✓ Google OAuth 콜백 라우트 생성
✓ 프로필 자동 생성 trigger 추가
✓ middleware.ts 세션 갱신 설정

딸깍. 끝.`}
            </CodeWindow>
          </div>
        </div>
      </div>
    </section>
  );
}
