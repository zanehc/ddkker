import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/server/admin-client";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ShareButton } from "@/components/ui/ShareButton";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Course } from "@/types";
import type { Metadata } from "next";
import { getCourseThumbnail } from "@/lib/course-thumbnails";
import { activeEnrollmentFilter } from "@/lib/enrollment";
import { isNativeAppRequest } from "@/lib/server/app-context";

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const supabase = createClient();
  const { data } = await supabase
    .from("courses")
    .select("title, description")
    .eq("slug", params.slug)
    .eq("published", true)
    .single();

  if (!data) return { title: "강의를 찾을 수 없습니다" };

  return {
    title: data.title,
    description: data.description ?? undefined,
  };
}

export default async function CourseDetailPage({ params }: PageProps) {
  const supabase = createClient();

  const { data: courseData } = await supabase
    .from("courses")
    .select("*")
    .eq("slug", params.slug)
    .eq("published", true)
    .single();

  if (!courseData) notFound();

  const course = courseData as Course;
  const isApp = isNativeAppRequest();
  const thumbnailUrl = getCourseThumbnail(course);

  // 현재 사용자 + 수강권/관리자 여부 (수업 클릭 가능 판정)
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let enrolled = false;
  let isAdmin = false;
  if (user) {
    const [{ data: enr }, { data: adm }] = await Promise.all([
      adminClient
        .from("enrollments")
        .select("id")
        .eq("user_id", user.id)
        .eq("course_id", course.id)
        .eq("status", "active")
        .or(activeEnrollmentFilter())
        .maybeSingle(),
      adminClient
        .from("admin_users")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    enrolled = !!enr;
    isAdmin = !!adm;
  }

  // 커리큘럼은 예비 구매자에게도 공개해야 하므로 서버에서 안전 컬럼만 조회(adminClient).
  // video_url은 클라이언트로 보내지 않고 "활성 여부(active)"로만 변환한다.
  const { data: lessonRows } = await adminClient
    .from("lessons")
    .select("id, title, sort_order, duration_min, tier, video_url")
    .eq("course_id", course.id)
    .eq("published", true)
    .order("sort_order", { ascending: true });

  type LessonRow = {
    id: number;
    title: string;
    duration_min: number | null;
    tier: "free" | "premium";
    active: boolean; // 영상이 연결되어 시청 가능
  };
  const lessons: LessonRow[] = (lessonRows ?? []).map(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (l: any) => ({
      id: l.id,
      title: l.title,
      duration_min: l.duration_min,
      tier: l.tier,
      active: !!l.video_url,
    })
  );

  // 강의 단위 접근권(무료강의/구매자/관리자)
  const courseUnlocked = course.tier === "free" || enrolled || isAdmin;

  const totalDuration = lessons.reduce(
    (sum, l) => sum + (l.duration_min ?? 0),
    0
  );
  const freeLessons = lessons.filter((l) => l.tier === "free").length;

  return (
    <main className="bg-canvas min-h-screen">
      <div className="max-w-[1200px] mx-auto px-6 py-10 md:py-16">
        <div className="grid lg:grid-cols-3 gap-8 lg:gap-12">
          {/* 좌측: 강의 정보 */}
          <div className="lg:col-span-2">
            {/* 브레드크럼 */}
            <div className="flex items-center gap-2 text-sm text-muted mb-6">
              <a href="/courses" className="hover:text-primary transition-colors">
                무료강의
              </a>
              <span>/</span>
              <span className="text-ink truncate min-w-0">{course.title}</span>
            </div>

            {/* 배지 */}
            <div className="flex gap-2 mb-4">
              <Badge variant={course.tier === "free" ? "free" : "primary"}>
                {course.tier === "free" ? "무료" : "프리미엄"}
              </Badge>
              {course.difficulty && (
                <Badge variant={course.difficulty}>
                  {course.difficulty === "beginner"
                    ? "입문"
                    : course.difficulty === "intermediate"
                    ? "중급"
                    : "고급"}
                </Badge>
              )}
            </div>

            {/* 제목 */}
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-display-md font-bold text-ink mb-4 break-words min-w-0">
                {course.title}
              </h1>
              <ShareButton title={course.title} path={`/courses/${course.slug}`} />
            </div>

            {course.description && (
              <p className="text-body text-lg leading-relaxed mb-8">
                {course.description}
              </p>
            )}

            {/* 썸네일 */}
            {thumbnailUrl && (
              <div className="aspect-video rounded-xl overflow-hidden bg-surface-card mb-10 relative">
                <Image
                  src={thumbnailUrl}
                  alt={course.title}
                  fill
                  className="object-cover"
                  priority
                />
              </div>
            )}

            {/* 수업 목록 */}
            <section>
              <h2 className="text-title-lg font-semibold text-ink mb-6">
                수업 목록{" "}
                <span className="text-muted font-normal text-sm">
                  ({lessons.length}개 수업)
                </span>
              </h2>

              {lessons.length === 0 ? (
                <p className="text-muted py-8 text-center">
                  아직 수업이 등록되지 않았습니다.
                </p>
              ) : (
                <div className="divide-y divide-hairline border border-hairline rounded-xl overflow-hidden">
                  {lessons.map((lesson, index) => {
                    const lessonUnlocked = lesson.tier === "free" || courseUnlocked;
                    const watchable = lesson.active && lessonUnlocked;
                    const rowInner = (
                      <>
                        <span className="text-sm text-muted w-6 flex-shrink-0 text-center">
                          {index + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-medium truncate ${
                              watchable ? "text-ink" : "text-muted"
                            }`}
                          >
                            {lesson.title}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          {lesson.duration_min && (
                            <span className="text-xs text-muted">
                              {lesson.duration_min}분
                            </span>
                          )}
                          {!lesson.active ? (
                            <span className="text-xs font-medium text-muted bg-surface-card px-2 py-0.5 rounded-pill">
                              준비중
                            </span>
                          ) : !lessonUnlocked ? (
                            <span className="text-xs font-medium text-primary">
                              {isApp ? "🔒 수강 계정 필요" : "🔒 구매 필요"}
                            </span>
                          ) : (
                            <span className="text-xs font-semibold text-primary">
                              ▶ 시청
                            </span>
                          )}
                        </div>
                      </>
                    );
                    return watchable ? (
                      <Link
                        key={lesson.id}
                        href={`/courses/${course.slug}/lessons/${lesson.id}`}
                        className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-4 min-h-[56px] bg-canvas hover:bg-surface-soft transition-colors"
                      >
                        {rowInner}
                      </Link>
                    ) : (
                      <div
                        key={lesson.id}
                        className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-4 min-h-[56px] bg-canvas"
                      >
                        {rowInner}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* 우측: 사이드바 */}
          <div className="lg:col-span-1 order-first lg:order-none">
            <div className="lg:sticky lg:top-24 bg-surface-soft border border-hairline rounded-xl p-6">
              <div className="space-y-4 mb-6 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted">수업 수</span>
                  <span className="font-medium text-ink">{lessons.length}개</span>
                </div>
                {totalDuration > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted">총 시간</span>
                    <span className="font-medium text-ink">
                      {Math.floor(totalDuration / 60) > 0
                        ? `${Math.floor(totalDuration / 60)}시간 `
                        : ""}
                      {totalDuration % 60 > 0 ? `${totalDuration % 60}분` : ""}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-muted">무료 수업</span>
                  <span className="font-medium text-ink">{freeLessons}개</span>
                </div>
                {course.difficulty && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted">난이도</span>
                    <Badge variant={course.difficulty}>
                      {course.difficulty === "beginner"
                        ? "입문"
                        : course.difficulty === "intermediate"
                        ? "중급"
                        : "고급"}
                    </Badge>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {course.tier === "premium" && isApp ? (
                  <>
                    {!user && (
                      <Button
                        href={`/auth/login?next=${encodeURIComponent(`/courses/${course.slug}`)}`}
                        variant="primary"
                        size="lg"
                        className="w-full"
                      >
                        로그인
                      </Button>
                    )}
                    {!courseUnlocked && (
                      <p className="text-sm text-muted text-center">
                        수강 중인 계정으로 로그인하면 시청할 수 있습니다.
                      </p>
                    )}
                    <Button href="/courses" variant="secondary" size="md" className="w-full">
                      무료 강의 보기
                    </Button>
                  </>
                ) : course.tier === "premium" ? (
                  <>
                    <Button href="/premium" variant="primary" size="lg" className="w-full">
                      프리미엄에서 구매하기
                    </Button>
                    <Button href="/courses" variant="secondary" size="md" className="w-full">
                      무료 강의 보기
                    </Button>
                  </>
                ) : (
                  <Button href="/courses" variant="secondary" size="md" className="w-full">
                    다른 강의 보기
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
