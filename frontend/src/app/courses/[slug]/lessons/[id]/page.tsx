import { createClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/server/admin-client";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LessonComments } from "@/components/lessons/LessonComments";
import { activeEnrollmentFilter } from "@/lib/enrollment";
import { isNativeAppRequest } from "@/lib/server/app-context";
import { getAdjacentLessons } from "@/lib/lesson-nav";
import { LessonNav } from "@/components/lessons/LessonNav";
import { LessonPlayer } from "@/components/lessons/LessonPlayer";
import { CurriculumSheet } from "@/components/lessons/CurriculumSheet";

export const dynamic = "force-dynamic";

interface PageProps {
  params: { slug: string; id: string };
}

export default async function LessonWatchPage({ params }: PageProps) {
  const supabase = createClient();
  const lessonId = Number(params.id);
  if (!Number.isFinite(lessonId)) notFound();

  // 강의 + 수업 메타 (게이팅은 아래에서 직접 수행하므로 adminClient로 조회)
  const { data: course } = await adminClient
    .from("courses")
    .select("id, title, slug, tier, published")
    .eq("slug", params.slug)
    .maybeSingle();
  if (!course || !course.published) notFound();

  const { data: lesson } = await adminClient
    .from("lessons")
    .select("id, course_id, title, duration_min, tier, video_url, body, published")
    .eq("id", lessonId)
    .maybeSingle();
  if (!lesson || lesson.course_id !== course.id || !lesson.published) notFound();

  // 사용자 + 접근권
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

  const unlocked =
    lesson.tier === "free" || course.tier === "free" || enrolled || isAdmin;
  const canComment = !!user && (course.tier === "free" || enrolled || isAdmin);

  const Breadcrumb = (
    <div className="flex items-center gap-2 text-sm text-muted mb-6">
      <Link href={`/courses/${course.slug}`} className="hover:text-primary transition-colors">
        {course.title}
      </Link>
      <span>/</span>
      <span className="text-ink truncate max-w-[280px]">{lesson.title}</span>
    </div>
  );

  // 미구매 프리미엄 → 잠금 화면
  if (!unlocked) {
    return (
      <main className="bg-canvas min-h-screen">
        <div className="max-w-[800px] mx-auto px-6 py-16">
          {Breadcrumb}
          <div className="border border-hairline rounded-xl p-12 text-center bg-surface-soft">
            <div className="text-3xl mb-3">🔒</div>
            <h1 className="text-title-lg font-bold text-ink mb-2">{lesson.title}</h1>
            {isNativeAppRequest() ? (
              <>
                <p className="text-muted text-sm mb-6">
                  수강 중인 계정으로 로그인하면 시청할 수 있습니다.
                </p>
                {!user && (
                  <Link
                    href={`/auth/login?next=${encodeURIComponent(`/courses/${course.slug}/lessons/${lessonId}`)}`}
                    className="inline-block py-3 px-6 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-active transition-colors"
                  >
                    로그인
                  </Link>
                )}
              </>
            ) : (
              <>
                <p className="text-muted text-sm mb-6">
                  이 수업은 강의를 구매한 회원만 시청할 수 있습니다.
                </p>
                <Link
                  href="/premium"
                  className="inline-block py-3 px-6 bg-primary text-white text-sm font-semibold rounded-md hover:bg-primary-active transition-colors"
                >
                  프리미엄에서 구매하기
                </Link>
              </>
            )}
          </div>
        </div>
      </main>
    );
  }

  // 목차 + 진도 (lesson_progress 미적용/오류 시 빈 값으로 처리)
  const { data: siblingRows } = await adminClient
    .from("lessons")
    .select("id, title, sort_order, tier")
    .eq("course_id", course.id)
    .eq("published", true)
    .order("sort_order", { ascending: true });
  const siblings = siblingRows ?? [];
  let completedIds = new Set<number>();
  if (user) {
    const { data: prog } = await supabase
      .from("lesson_progress")
      .select("lesson_id")
      .eq("user_id", user.id)
      .in("lesson_id", siblings.map((l) => l.id));
    completedIds = new Set((prog ?? []).map((p) => p.lesson_id as number));
  }
  const { prev, next } = getAdjacentLessons(siblings, lessonId);
  const courseOpen = course.tier === "free" || enrolled || isAdmin;
  const curriculumItems = siblings.map((l) => ({
    id: l.id,
    title: l.title as string,
    completed: completedIds.has(l.id),
    locked: !(l.tier === "free" || courseOpen),
  }));

  return (
    <main className="bg-canvas min-h-screen">
      <div className="max-w-[900px] mx-auto px-6 py-12">
        {Breadcrumb}

        <h1 className="text-display-sm font-bold text-ink mb-1">{lesson.title}</h1>
        {lesson.duration_min && (
          <p className="text-sm text-muted mb-6">러닝타임 {lesson.duration_min}분</p>
        )}

        {/* 영상 영역 */}
        <LessonPlayer
          lessonId={lesson.id}
          videoUrl={(lesson.video_url as string | null) ?? null}
          loggedIn={!!user}
          initialCompleted={completedIds.has(lesson.id)}
        />

        <div className="flex justify-end mb-2">
          <CurriculumSheet
            courseSlug={course.slug}
            currentId={lesson.id}
            items={curriculumItems}
          />
        </div>

        {/* 강의 노트 */}
        {lesson.body && (
          <section className="mb-10">
            <h2 className="text-title-md font-semibold text-ink mb-3">강의 노트</h2>
            <div className="prose prose-sm max-w-none text-body whitespace-pre-wrap leading-relaxed">
              {lesson.body}
            </div>
          </section>
        )}

        <LessonNav
          courseSlug={course.slug}
          prev={prev ? { id: prev.id, title: prev.title as string } : null}
          next={next ? { id: next.id, title: next.title as string } : null}
        />

        {/* 댓글/대댓글 */}
        <section className="border-t border-hairline pt-8">
          <LessonComments
            lessonId={lesson.id}
            canComment={canComment}
            currentUserId={user?.id ?? null}
            isApp={isNativeAppRequest()}
          />
        </section>
      </div>
    </main>
  );
}
