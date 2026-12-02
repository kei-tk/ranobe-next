-- 登録したユーザーのプロフィールを作るトリガー (本番ではライトノベル側の 022_user_features.sql で作成)。
-- auth スキーマは Supabase が管理するので、dump-schema.sh の書き出しには含まれない。ここで同じものを作る
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
