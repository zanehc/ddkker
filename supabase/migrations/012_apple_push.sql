-- 012_apple_push.sql
-- 모바일 앱: Sign in with Apple 토큰 보관, 푸시 알림 기기 토큰 (idempotent: 여러 번 실행해도 안전).
--   1) apple_tokens  : 계정 삭제 때 Apple 연결을 끊기 위한 refresh token (App Store 심사 지침 5.1.1(v))
--   2) device_tokens : FCM 기기 토큰 (iOS·Android)
-- 두 테이블 모두 RLS 를 켜고 정책을 만들지 않는다 → 서버(service_role)만 읽고 쓴다.
-- 사용자가 삭제되면 FK CASCADE 로 함께 지워진다.

-- 1) apple_tokens -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS apple_tokens (
  user_id       UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
  refresh_token TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE apple_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON apple_tokens FROM anon, authenticated;
GRANT ALL ON apple_tokens TO service_role;

-- 2) device_tokens ----------------------------------------------------------
CREATE TABLE IF NOT EXISTS device_tokens (
  id           BIGSERIAL PRIMARY KEY,
  user_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token        TEXT NOT NULL UNIQUE,
  platform     TEXT NOT NULL CHECK (platform IN ('ios','android')),
  app_version  TEXT,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS device_tokens_user_id_idx ON device_tokens(user_id);
ALTER TABLE device_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON device_tokens FROM anon, authenticated;
GRANT ALL ON device_tokens TO service_role;
GRANT USAGE, SELECT ON SEQUENCE device_tokens_id_seq TO service_role;

-- 검증: 두 테이블 모두 RLS 가 켜져 있고 정책이 없어야 한다(= 일반 사용자는 접근 불가).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['apple_tokens','device_tokens'] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = ('public.' || t)::regclass) THEN
      RAISE EXCEPTION '% RLS 가 꺼져 있습니다', t;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = t) THEN
      RAISE EXCEPTION '% 에 정책이 있습니다(서버 전용이어야 함)', t;
    END IF;
  END LOOP;
END $$;
