import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/Button";
import Link from "next/link";
import { ReportBlockMenu } from "@/components/community/ReportBlockMenu";
import { filterBlocked, getBlockedIds } from "@/lib/moderation";
import type { Post } from "@/types";

// 사용자별 차단 필터를 적용하므로 항상 동적 렌더링
export const dynamic = "force-dynamic";

export const metadata = {
  title: "커뮤니티",
  description: "바이브코딩, SaaS 개발 관련 Q&A와 수강 후기를 나눠보세요.",
};

type BoardType = "qa" | "review" | "project";

const BOARD_LABELS: Record<BoardType | "all", string> = {
  all: "전체",
  qa: "Q&A",
  review: "수강 후기",
  project: "프로젝트",
};

interface PageProps {
  searchParams: { board?: string };
}

type PostWithProfile = Post & {
  profiles: { display_name: string | null } | null;
};

export default async function CommunityPage({ searchParams }: PageProps) {
  const supabase = createClient();
  const activeBoard = (searchParams.board ?? "all") as BoardType | "all";

  let query = supabase
    .from("posts")
    .select("id, board, title, views, is_pinned, created_at, user_id, profiles(display_name)")
    .eq("is_hidden", false)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(50);

  if (activeBoard !== "all") {
    query = query.eq("board", activeBoard);
  }

  const { data: postsData } = await query;

  // 현재 사용자 확인 (글쓰기 버튼·차단 필터용)
  const { data: { user } } = await supabase.auth.getUser();
  const blockedIds = await getBlockedIds(supabase, user?.id);
  const posts: PostWithProfile[] = filterBlocked(
    (postsData ?? []) as unknown as PostWithProfile[],
    blockedIds
  );

  return (
    <main className="bg-canvas min-h-screen">
      <div className="max-w-[1000px] mx-auto px-6 py-10 md:py-16">
        {/* 헤더 */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-8">
          <div>
            <h1 className="text-display-lg font-bold text-ink mb-2">
              커뮤니티
            </h1>
            <p className="text-muted">
              Q&A, 수강 후기, 프로젝트 공유를 나눠보세요.
            </p>
          </div>
          {user ? (
            <Button href="/community/new" variant="primary">
              글쓰기
            </Button>
          ) : (
            <Button href="/auth/login" variant="secondary">
              로그인 후 글쓰기
            </Button>
          )}
        </div>

        {/* 게시판 탭 */}
        <div className="flex flex-wrap gap-2 mb-8">
          {(Object.keys(BOARD_LABELS) as Array<BoardType | "all">).map((board) => (
            <Link
              key={board}
              href={board === "all" ? "/community" : `/community?board=${board}`}
              className={`inline-flex items-center min-h-[44px] px-4 rounded-pill text-sm font-medium border transition-colors ${
                activeBoard === board
                  ? "bg-primary text-white border-primary"
                  : "bg-canvas text-muted border-hairline hover:border-primary/40 hover:text-ink"
              }`}
            >
              {BOARD_LABELS[board]}
            </Link>
          ))}
        </div>

        {/* 게시글 목록 */}
        {posts.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-muted text-lg mb-4">
              아직 게시글이 없습니다.
            </p>
            {user && (
              <Button href="/community/new" variant="primary">
                첫 번째 글 작성하기
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-hairline border border-hairline rounded-xl overflow-hidden">
            {posts.map((post) => (
              <div
                key={post.id}
                className="flex items-start bg-canvas hover:bg-surface-soft transition-colors"
              >
              <Link
                href={`/community/${post.id}`}
                className="flex flex-1 min-w-0 items-start gap-4 pl-5 py-4"
              >
                {/* 게시판 배지 */}
                <span
                  className={`flex-shrink-0 mt-0.5 text-xs font-semibold uppercase px-2 py-1 rounded ${
                    post.board === "qa"
                      ? "bg-primary/10 text-primary"
                      : post.board === "review"
                      ? "bg-success/10 text-success"
                      : "bg-accent-amber/20 text-amber-700"
                  }`}
                >
                  {BOARD_LABELS[post.board]}
                </span>

                {/* 제목 + 메타 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start gap-2">
                    {post.is_pinned && (
                      <span className="flex-shrink-0 text-primary text-xs mt-0.5">
                        📌
                      </span>
                    )}
                    <h2 className="text-sm font-medium text-ink line-clamp-1 hover:text-primary transition-colors">
                      {post.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-muted">
                      {post.user_id === null ? "탈퇴한 회원" : (post.profiles?.display_name ?? "익명")}
                    </span>
                    <span className="text-xs text-muted">
                      {new Date(post.created_at).toLocaleDateString("ko-KR")}
                    </span>
                    <span className="text-xs text-muted">
                      조회 {post.views.toLocaleString()}
                    </span>
                  </div>
                </div>
              </Link>
              <div className="pr-2 pt-2 shrink-0">
                <ReportBlockMenu
                  targetType="post"
                  targetId={post.id}
                  authorId={post.user_id}
                  currentUserId={user?.id ?? null}
                />
              </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
