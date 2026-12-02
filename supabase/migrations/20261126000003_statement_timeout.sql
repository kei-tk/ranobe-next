-- 本番の 042_statement_timeout.sql と同じ。アプリが使う anon / authenticated の時間切れを 20秒にする。
-- ロールの設定は scripts/dump-schema.sh の書き出し (表・関数などの構造) に入らないので、
-- 本番に流したあとも、このファイルは消さずに残す
ALTER ROLE anon SET statement_timeout = '20s';
ALTER ROLE authenticated SET statement_timeout = '20s';

NOTIFY pgrst, 'reload config';
