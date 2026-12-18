-- supabase/tests/rls_test.sql
-- Supabase SQL Editor에서 각 케이스 실행하여 결과 확인

-- [1] 익명 사용자는 premium lesson video_url을 볼 수 없어야 함
SET request.jwt.claims TO '{}';
SELECT id, title, video_url FROM lessons WHERE tier = 'premium';
-- 기대: 0 rows (RLS 차단)

-- [2] 사용자는 다른 user_id로 게시글을 INSERT할 수 없어야 함
SET request.jwt.claims TO '{"sub": "user-a-uuid", "role": "authenticated"}';
INSERT INTO posts (user_id, board, title, content)
VALUES ('other-user-uuid', 'qa', '테스트', '내용');
-- 기대: RLS violation 에러

-- [3] 관리자는 모든 posts를 볼 수 있어야 함
-- (admin_users에 해당 user_id가 있을 때)

-- ─────────────────────────────────────────────
-- 011_app_readiness 케이스 (011 적용 후 실행)
-- user-a-uuid / user-b-uuid 는 실제 테스트 사용자 UUID로 치환
-- ─────────────────────────────────────────────

-- [11-1] 다른 사람의 차단 목록은 조회되지 않아야 함
SET request.jwt.claims TO '{"sub": "user-b-uuid", "role": "authenticated"}';
SELECT * FROM user_blocks WHERE blocker_id = 'user-a-uuid';
-- 기대: 0 rows

-- [11-2] 다른 reporter_id로 신고 INSERT 불가
SET request.jwt.claims TO '{"sub": "user-a-uuid", "role": "authenticated"}';
INSERT INTO reports (reporter_id, target_type, target_id, reason)
VALUES ('user-b-uuid', 'post', 1, 'spam');
-- 기대: RLS violation 에러

-- [11-3] 일반 사용자는 reports를 조회할 수 없어야 함
SET request.jwt.claims TO '{"sub": "user-a-uuid", "role": "authenticated"}';
SELECT * FROM reports;
-- 기대: 0 rows

-- [11-4] 다른 사람의 lesson_progress는 조회되지 않아야 함
SET request.jwt.claims TO '{"sub": "user-b-uuid", "role": "authenticated"}';
SELECT * FROM lesson_progress WHERE user_id = 'user-a-uuid';
-- 기대: 0 rows

-- [11-5] 글·결제가 있는 사용자를 auth.users에서 삭제해도 성공, 결제 기록은 user_id NULL로 보존
-- (service role / SQL Editor 에서 실행. 테스트 전용 계정에서만!)
-- DELETE FROM auth.users WHERE id = 'user-with-posts-and-payments-uuid';
-- 기대: DELETE 성공 (FK 에러 없음)
-- SELECT payment_id, user_id FROM payments WHERE payment_id = '<해당 결제 payment_id>';
-- 기대: 행이 남아 있고 user_id IS NULL
-- SELECT id, user_id FROM posts WHERE id = <해당 글 id>;
-- 기대: 행이 남아 있고 user_id IS NULL

-- [11-6] find_user_id_by_email 은 service_role 에서만 실행 가능
SET request.jwt.claims TO '{"sub": "user-a-uuid", "role": "authenticated"}';
SELECT find_user_id_by_email('someone@example.com');
-- 기대: permission denied for function find_user_id_by_email

-- [11-7] 숨김 처리된 댓글은 anon/일반 사용자가 조회할 수 없어야 함
-- (service role 로 comments.is_hidden=true 로 만든 뒤)
SET request.jwt.claims TO '{"sub": "user-b-uuid", "role": "authenticated"}';
SELECT * FROM comments WHERE id = <hidden comment id>;
-- 기대: 0 rows (작성자 본인·관리자는 조회 가능)
RESET role;
SET ROLE anon;
SELECT * FROM comments WHERE id = <hidden comment id>;
-- 기대: 0 rows

-- [12-1] apple_tokens / device_tokens 는 서버(service_role) 전용 — 일반 사용자는 읽지도 쓰지도 못해야 함
SET ROLE authenticated;
SET request.jwt.claims TO '{"sub": "user-a-uuid", "role": "authenticated"}';
SELECT * FROM apple_tokens;
-- 기대: permission denied for table apple_tokens
SELECT * FROM device_tokens;
-- 기대: permission denied for table device_tokens
INSERT INTO device_tokens (user_id, token, platform) VALUES ('user-a-uuid', 'x', 'ios');
-- 기대: permission denied for table device_tokens
RESET role;
SET ROLE anon;
SELECT * FROM device_tokens;
-- 기대: permission denied for table device_tokens
RESET role;
