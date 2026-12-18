-- 011_app_readiness.sql
-- 모바일 앱 출시 대비 DB 변경 (idempotent: 여러 번 실행해도 안전).
--   1) profiles : kakao_id, deleted_at, provider CHECK 확장(+apple/email), kakao_id 백필
--   2) find_user_id_by_email() : 이메일 → auth.users.id (service_role 전용)
--   3) 탈퇴 시 결제·수강 기록 보존 : payments/enrollments.user_id NULL 허용 + ON DELETE SET NULL
--      (전자상거래법 5년 보존). 게시글·댓글도 user_id NOT NULL 해제.
--   4) reports / user_blocks / lesson_progress 신설 + RLS
--   5) 판매 문구 정정: 시드 highlights의 "영구 수강" → "12개월 수강" (010과 동일, 재실행 안전)

-- 1) profiles ---------------------------------------------------------------
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS kakao_id TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- UNIQUE(kakao_id): NULL은 중복 허용. 컬럼 UNIQUE 대신 이름 있는 unique index로 멱등 보장.
CREATE UNIQUE INDEX IF NOT EXISTS profiles_kakao_id_key ON profiles(kakao_id);

-- provider CHECK 교체. handle_new_user()가 넣는 값은 meta.provider 또는 기본 'google'
-- (이메일 가입도 meta.provider가 없으면 'google'로 들어감) → 모두 허용 집합에 포함.
-- 기존 CHECK 이름과 무관하게 provider 컬럼에 걸린 CHECK를 모두 제거 후 재생성.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT c.conname FROM pg_constraint c
    WHERE c.conrelid = 'public.profiles'::regclass
      AND c.contype = 'c'
      AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute
                            WHERE attrelid = 'public.profiles'::regclass AND attname = 'provider')]
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;
ALTER TABLE profiles
  ADD CONSTRAINT profiles_provider_check
  CHECK (provider IN ('google','kakao','email','apple'));

-- 기존 카카오 가입자 백필 (auth.users.raw_user_meta_data.kakao_id)
-- 중복값이 있어도 unique 위반으로 실패하지 않도록 사용자당 가장 오래된 1건만 대상.
UPDATE profiles p
SET kakao_id = src.kakao_id
FROM (
  SELECT DISTINCT ON (u.raw_user_meta_data->>'kakao_id')
         u.id, u.raw_user_meta_data->>'kakao_id' AS kakao_id
  FROM auth.users u
  WHERE COALESCE(u.raw_user_meta_data->>'kakao_id', '') <> ''
  ORDER BY u.raw_user_meta_data->>'kakao_id', u.created_at
) src
WHERE p.id = src.id
  AND p.kakao_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM profiles x WHERE x.kakao_id = src.kakao_id);

-- 2) find_user_id_by_email ---------------------------------------------------
CREATE OR REPLACE FUNCTION find_user_id_by_email(p_email text)
RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT id FROM auth.users WHERE lower(email) = lower(p_email) LIMIT 1;
$$;
REVOKE ALL ON FUNCTION find_user_id_by_email(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION find_user_id_by_email(text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION find_user_id_by_email(text) TO service_role;

-- 3) 탈퇴 시 기록 보존 --------------------------------------------------------
-- payments
ALTER TABLE payments ALTER COLUMN user_id DROP NOT NULL;

-- enrollments (UNIQUE(user_id, course_id)는 NULL 중복 허용이라 유지)
ALTER TABLE enrollments ALTER COLUMN user_id DROP NOT NULL;

-- user_id FK를 이름과 무관하게 모두 제거 후 SET NULL FK로 재생성, 결과 검증.
DO $$
DECLARE r record; t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['payments','enrollments'] LOOP
    FOR r IN
      SELECT c.conname FROM pg_constraint c
      WHERE c.conrelid = format('public.%I', t)::regclass
        AND c.contype = 'f'
        AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute
                              WHERE attrelid = format('public.%I', t)::regclass AND attname = 'user_id')]
    LOOP
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', t, r.conname);
    END LOOP;
    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL',
      t, t || '_user_id_fkey');
  END LOOP;

  -- 검증: 각 테이블의 user_id FK가 정확히 1개이고 ON DELETE SET NULL('n')이어야 함
  FOREACH t IN ARRAY ARRAY['payments','enrollments'] LOOP
    IF (SELECT count(*) FROM pg_constraint c
        WHERE c.conrelid = format('public.%I', t)::regclass AND c.contype = 'f'
          AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute
                                WHERE attrelid = format('public.%I', t)::regclass AND attname = 'user_id')]
          AND c.confdeltype = 'n') <> 1
       OR (SELECT count(*) FROM pg_constraint c
        WHERE c.conrelid = format('public.%I', t)::regclass AND c.contype = 'f'
          AND c.conkey = ARRAY[(SELECT attnum FROM pg_attribute
                                WHERE attrelid = format('public.%I', t)::regclass AND attname = 'user_id')]) <> 1
    THEN
      RAISE EXCEPTION '011: %.user_id FK is not a single ON DELETE SET NULL constraint', t;
    END IF;
  END LOOP;
END $$;

-- 커뮤니티: FK는 이미 SET NULL이나 NOT NULL이 충돌하므로 해제
ALTER TABLE posts           ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE comments        ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE lesson_comments ALTER COLUMN user_id DROP NOT NULL;

-- 신고 처리(숨김)용: comments에는 is_hidden이 없으므로 추가 (posts/lesson_comments는 이미 있음)
ALTER TABLE comments ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN NOT NULL DEFAULT false;

-- 숨김 댓글은 일반 조회 불가 (lesson_comments 008 패턴과 동일)
DROP POLICY IF EXISTS "comments_select" ON comments;
CREATE POLICY "comments_select" ON comments
  FOR SELECT USING (is_hidden = false OR is_admin() OR auth.uid() = user_id);

-- 4) reports ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
  id          BIGSERIAL PRIMARY KEY,
  reporter_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('post','comment','lesson_comment')),
  target_id   BIGINT NOT NULL,
  reason      TEXT NOT NULL CHECK (reason IN ('spam','abuse','sexual','illegal','other')),
  detail      TEXT,
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  UNIQUE (reporter_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS reports_status_idx ON reports(status, created_at DESC);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "reports_insert_own" ON reports;
CREATE POLICY "reports_insert_own" ON reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);
DROP POLICY IF EXISTS "reports_select_admin" ON reports;
CREATE POLICY "reports_select_admin" ON reports
  FOR SELECT USING (is_admin());
DROP POLICY IF EXISTS "reports_update_admin" ON reports;
CREATE POLICY "reports_update_admin" ON reports
  FOR UPDATE USING (is_admin()) WITH CHECK (is_admin());

GRANT SELECT, INSERT, UPDATE ON reports TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE reports_id_seq TO authenticated;

-- user_blocks ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_blocks (
  blocker_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  blocked_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

ALTER TABLE user_blocks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "user_blocks_select_own" ON user_blocks;
CREATE POLICY "user_blocks_select_own" ON user_blocks
  FOR SELECT USING (auth.uid() = blocker_id);
DROP POLICY IF EXISTS "user_blocks_insert_own" ON user_blocks;
CREATE POLICY "user_blocks_insert_own" ON user_blocks
  FOR INSERT WITH CHECK (auth.uid() = blocker_id);
DROP POLICY IF EXISTS "user_blocks_delete_own" ON user_blocks;
CREATE POLICY "user_blocks_delete_own" ON user_blocks
  FOR DELETE USING (auth.uid() = blocker_id);

GRANT SELECT, INSERT, DELETE ON user_blocks TO authenticated;

-- lesson_progress -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id      UUID    NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  lesson_id    INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, lesson_id)
);

ALTER TABLE lesson_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "lesson_progress_select_own" ON lesson_progress;
CREATE POLICY "lesson_progress_select_own" ON lesson_progress
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "lesson_progress_insert_own" ON lesson_progress;
CREATE POLICY "lesson_progress_insert_own" ON lesson_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "lesson_progress_delete_own" ON lesson_progress;
CREATE POLICY "lesson_progress_delete_own" ON lesson_progress
  FOR DELETE USING (auth.uid() = user_id);

GRANT SELECT, INSERT, DELETE ON lesson_progress TO authenticated;

-- 5) 판매 문구 정정 (highlights는 JSONB 문자열 배열) --------------------------
UPDATE courses
SET highlights = REPLACE(highlights::text, '영구 수강', '12개월 수강')::jsonb
WHERE highlights::text LIKE '%영구 수강%';
