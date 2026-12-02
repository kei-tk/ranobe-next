-- 本番にまだ流していない修正 (ライトノベル側の backend/migrations/041_series_read_policy.sql と同じ内容)。
-- 本番に 041 を流してから ./scripts/dump-schema.sh で土台を取り直したら、このファイルは消してよい
-- (何度流しても同じ結果になるように書いてあるので、残っていても害はない)

DROP POLICY IF EXISTS "openbd_test_series read" ON openbd_test_series;
CREATE POLICY "openbd_test_series read" ON openbd_test_series FOR SELECT TO anon, authenticated USING (true);

REVOKE EXECUTE ON FUNCTION recommend_for_me(int) FROM anon;

NOTIFY pgrst, 'reload schema';
