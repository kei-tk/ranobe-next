


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "public";






CREATE OR REPLACE FUNCTION "public"."_like_escape"("p" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    AS $$ SELECT replace(replace(replace(p, '\', '\\'), '%', '\%'), '_', '\_') $$;


ALTER FUNCTION "public"."_like_escape"("p" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."card_released_date"("p_book_dates" "date"[], "p_latest" "date") RETURNS "date"
    LANGUAGE "sql" STABLE PARALLEL SAFE
    AS $$
    SELECT CASE
        WHEN cardinality(p_book_dates) > 0 THEN
            (SELECT max(d) FROM unnest(p_book_dates) d WHERE d <= (now() AT TIME ZONE 'Asia/Tokyo')::date)
        WHEN p_latest <= (now() AT TIME ZONE 'Asia/Tokyo')::date THEN p_latest
    END
$$;


ALTER FUNCTION "public"."card_released_date"("p_book_dates" "date"[], "p_latest" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."card_visible"("p_book_dates" "date"[], "p_latest" "date") RETURNS boolean
    LANGUAGE "sql" STABLE PARALLEL SAFE
    AS $$
    SELECT card_released_date(p_book_dates, p_latest) IS NOT NULL
        OR (cardinality(p_book_dates) = 0 AND p_latest IS NULL)
$$;


ALTER FUNCTION "public"."card_visible"("p_book_dates" "date"[], "p_latest" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cards_by_ids"("p_ids" "uuid"[]) RETURNS TABLE("series_id" "uuid", "series_title" "text", "author" "text", "illustrator" "text", "imprint" "text", "volume_count" integer, "latest_published_date" "date", "popularity_score" integer, "genre_tags" "text"[], "atmosphere_tags" "text"[], "sub_genre_tags" "text"[], "cover_image_url" "text", "synopsis" "text")
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    SELECT c.series_id, c.series_title, c.author, c.illustrator, c.imprint, c.volume_count,
           card_released_date(c.book_dates, c.latest_published_date), c.popularity_score,
           c.genre_tags, c.atmosphere_tags, c.sub_genre_tags, c.cover_image_url, c.synopsis
      FROM series_cards c
     WHERE c.series_id = ANY (p_ids)
       AND card_visible(c.book_dates, c.latest_published_date)
$$;


ALTER FUNCTION "public"."cards_by_ids"("p_ids" "uuid"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."facet_counts"("p_q" "text" DEFAULT NULL::"text", "p_author" "text" DEFAULT NULL::"text") RETURNS TABLE("category" "text", "tag" "text", "n" integer)
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public', 'extensions'
    AS $$
    WITH hit AS (
        SELECT c.genre_tags, c.atmosphere_tags, c.sub_genre_tags
          FROM series_cards c
         WHERE card_visible(c.book_dates, c.latest_published_date)
           AND (nullif(btrim(p_q), '') IS NULL
                OR c.search_text ILIKE '%' || _like_escape(btrim(p_q)) || '%')
           AND (p_author IS NULL OR c.author = p_author)
    )
    SELECT 'genre', t, count(*)::int FROM hit, unnest(hit.genre_tags) t GROUP BY t
    UNION ALL
    SELECT 'atmosphere', t, count(*)::int FROM hit, unnest(hit.atmosphere_tags) t GROUP BY t
    UNION ALL
    SELECT 'sub_genre', t, count(*)::int FROM hit, unnest(hit.sub_genre_tags) t GROUP BY t
$$;


ALTER FUNCTION "public"."facet_counts"("p_q" "text", "p_author" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    INSERT INTO public.profiles (id, display_name)
    VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)));
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."recent_releases"("p_days" integer DEFAULT 30, "p_min" integer DEFAULT 12, "p_fallback" integer DEFAULT 100) RETURNS TABLE("series_id" "uuid", "series_title" "text", "author" "text", "illustrator" "text", "imprint" "text", "volume_count" integer, "latest_published_date" "date", "popularity_score" integer, "genre_tags" "text"[], "atmosphere_tags" "text"[], "sub_genre_tags" "text"[], "cover_image_url" "text", "synopsis" "text")
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    WITH today AS (SELECT (now() AT TIME ZONE 'Asia/Tokyo')::date AS d),
    released AS (
        SELECT c.*, card_released_date(c.book_dates, c.latest_published_date) AS released
          FROM series_cards c
    ),
    recent AS (
        SELECT r.* FROM released r, today WHERE r.released BETWEEN today.d - p_days AND today.d
    )
    SELECT c.series_id, c.series_title, c.author, c.illustrator, c.imprint, c.volume_count,
           c.released AS latest_published_date, c.popularity_score, c.genre_tags, c.atmosphere_tags,
           c.sub_genre_tags, c.cover_image_url, c.synopsis
      FROM recent c
     WHERE (SELECT count(*) FROM recent) >= p_min
    UNION ALL
    SELECT * FROM (
        SELECT c.series_id, c.series_title, c.author, c.illustrator, c.imprint, c.volume_count,
               c.released AS latest_published_date, c.popularity_score, c.genre_tags, c.atmosphere_tags,
               c.sub_genre_tags, c.cover_image_url, c.synopsis
          FROM released c
         WHERE c.released IS NOT NULL
           AND (SELECT count(*) FROM recent) < p_min
         ORDER BY c.released DESC, c.series_id
         LIMIT p_fallback
    ) f
    ORDER BY latest_published_date DESC, series_id
$$;


ALTER FUNCTION "public"."recent_releases"("p_days" integer, "p_min" integer, "p_fallback" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."recommend_for_me"("p_limit" integer DEFAULT 12) RETURNS TABLE("series_id" "uuid", "score" real)
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public', 'extensions'
    AS $$
    SELECT * FROM recommend_series(
        ARRAY(
            SELECT DISTINCT x.series_id FROM (
                (SELECT f.series_id FROM favorite_series f
                  WHERE f.user_id = auth.uid() ORDER BY f.created_at DESC LIMIT 50)
                UNION ALL
                (SELECT r.series_id FROM read_series r
                  WHERE r.user_id = auth.uid() LIMIT 50)
            ) x
        ),
        p_limit)
$$;


ALTER FUNCTION "public"."recommend_for_me"("p_limit" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."recommend_series"("p_series_ids" "uuid"[], "p_limit" integer DEFAULT 12) RETURNS TABLE("series_id" "uuid", "score" real)
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public', 'extensions'
    AS $$
    WITH c AS (
        SELECT avg(theme) AS theme, avg(mood) AS mood, avg(reader) AS reader
          FROM series_vectors WHERE series_id = ANY (p_series_ids)
    ), cand AS (
        SELECT v.series_id,
               (v.theme  <#> c.theme)  * -1 AS c_theme,
               (v.mood   <#> c.mood)   * -1 AS c_mood,
               (v.reader <#> c.reader) * -1 AS c_reader
          FROM series_vectors v, c
         WHERE c.theme IS NOT NULL AND NOT (v.series_id = ANY (p_series_ids))
    ), ranked AS (
        SELECT series_id,
               percent_rank() OVER (ORDER BY c_theme)  AS p_theme,
               percent_rank() OVER (ORDER BY c_mood)   AS p_mood,
               percent_rank() OVER (ORDER BY c_reader) AS p_reader
          FROM cand
    )
    SELECT series_id,
           (p_theme + p_theme ^ 2 + p_mood + p_mood ^ 2 + p_reader + p_reader ^ 2)::real AS score
      FROM ranked
     ORDER BY score DESC, series_id
     LIMIT p_limit
$$;


ALTER FUNCTION "public"."recommend_series"("p_series_ids" "uuid"[], "p_limit" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."refresh_series_card"("p_series_id" "uuid") RETURNS "void"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    DELETE FROM series_cards c
     WHERE c.series_id = p_series_id
       AND NOT EXISTS (SELECT 1 FROM openbd_test_series s
                        WHERE s.id = p_series_id AND s.parent_series_id IS NULL
                          AND NOT coalesce(s.is_special_edition, false));

    INSERT INTO series_cards (series_id, series_title, author, illustrator, imprint, volume_count,
                              latest_published_date, popularity_score, genre_tags, atmosphere_tags,
                              sub_genre_tags, cover_image_url, search_text, book_dates, synopsis, updated_at)
    SELECT s.id, s.series_title, s.author, s.illustrator, s.imprint, s.volume_count,
           s.latest_published_date, s.popularity_score,
           coalesce(s.genre_tags, '{}'), coalesce(s.atmosphere_tags, '{}'), coalesce(s.sub_genre_tags, '{}'),
           coalesce(
               (SELECT b.cover_image_url FROM openbd_test_books b
                 WHERE b.series_id = s.id AND b.cover_image_url IS NOT NULL AND b.cover_image_url <> ''
                 ORDER BY coalesce(b.volume_number, 0) DESC, b.published_date DESC NULLS LAST
                 LIMIT 1),
               s.cover_image_url),
           concat_ws(' ', s.series_title, s.author, s.illustrator, s.imprint, coalesce(s.synopsis, s.description),
                     array_to_string(coalesce(s.genre_tags, '{}') || coalesce(s.atmosphere_tags, '{}')
                                     || coalesce(s.sub_genre_tags, '{}'), ' ')),
           coalesce((SELECT array_agg(DISTINCT b.published_date ORDER BY b.published_date)
                       FROM openbd_test_books b
                      WHERE b.series_id = s.id AND b.published_date IS NOT NULL), '{}'),
           nullif(btrim(coalesce(s.synopsis, s.description)), ''),
           now()
      FROM openbd_test_series s
     WHERE s.id = p_series_id AND s.parent_series_id IS NULL AND NOT coalesce(s.is_special_edition, false)
    ON CONFLICT (series_id) DO UPDATE SET
        series_title = EXCLUDED.series_title, author = EXCLUDED.author, illustrator = EXCLUDED.illustrator,
        imprint = EXCLUDED.imprint, volume_count = EXCLUDED.volume_count,
        latest_published_date = EXCLUDED.latest_published_date, popularity_score = EXCLUDED.popularity_score,
        genre_tags = EXCLUDED.genre_tags, atmosphere_tags = EXCLUDED.atmosphere_tags,
        sub_genre_tags = EXCLUDED.sub_genre_tags, cover_image_url = EXCLUDED.cover_image_url,
        search_text = EXCLUDED.search_text, book_dates = EXCLUDED.book_dates, synopsis = EXCLUDED.synopsis,
        updated_at = now();
$$;


ALTER FUNCTION "public"."refresh_series_card"("p_series_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."search_series"("p_q" "text" DEFAULT NULL::"text", "p_genres" "text"[] DEFAULT '{}'::"text"[], "p_atmospheres" "text"[] DEFAULT '{}'::"text"[], "p_sub_genres" "text"[] DEFAULT '{}'::"text"[], "p_tag_mode" "text" DEFAULT 'and'::"text", "p_author" "text" DEFAULT NULL::"text", "p_sort" "text" DEFAULT 'new'::"text", "p_limit" integer DEFAULT 48, "p_offset" integer DEFAULT 0) RETURNS TABLE("series_id" "uuid", "series_title" "text", "author" "text", "illustrator" "text", "imprint" "text", "volume_count" integer, "latest_published_date" "date", "popularity_score" integer, "genre_tags" "text"[], "atmosphere_tags" "text"[], "sub_genre_tags" "text"[], "cover_image_url" "text", "synopsis" "text", "total" bigint)
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public', 'extensions'
    AS $$
    WITH sel AS (
        SELECT coalesce(p_genres, '{}') || coalesce(p_atmospheres, '{}') || coalesce(p_sub_genres, '{}') AS tags
    ), hit AS (
        SELECT c.*, card_released_date(c.book_dates, c.latest_published_date) AS released
          FROM series_cards c, sel
         WHERE card_visible(c.book_dates, c.latest_published_date)
           AND (nullif(btrim(p_q), '') IS NULL
                OR c.search_text ILIKE '%' || _like_escape(btrim(p_q)) || '%')
           AND (p_author IS NULL OR c.author = p_author)
           AND (cardinality(sel.tags) = 0
                OR (p_tag_mode = 'or'  AND (c.genre_tags || c.atmosphere_tags || c.sub_genre_tags) && sel.tags)
                OR (p_tag_mode <> 'or' AND (c.genre_tags || c.atmosphere_tags || c.sub_genre_tags) @> sel.tags))
    )
    SELECT h.series_id, h.series_title, h.author, h.illustrator, h.imprint, h.volume_count,
           h.released AS latest_published_date, h.popularity_score, h.genre_tags, h.atmosphere_tags,
           h.sub_genre_tags, h.cover_image_url, h.synopsis, count(*) OVER () AS total
      FROM hit h
     ORDER BY
        CASE WHEN p_sort = 'popularity' THEN h.popularity_score END DESC NULLS LAST,
        CASE WHEN p_sort = 'title' THEN h.series_title END ASC,
        h.released DESC NULLS LAST,
        h.series_id
     LIMIT least(greatest(p_limit, 1), 100) OFFSET greatest(p_offset, 0)
$$;


ALTER FUNCTION "public"."search_series"("p_q" "text", "p_genres" "text"[], "p_atmospheres" "text"[], "p_sub_genres" "text"[], "p_tag_mode" "text", "p_author" "text", "p_sort" "text", "p_limit" integer, "p_offset" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    IF current_setting('app.skip_updated_at', true) = 'on' THEN
        RETURN NEW;
    END IF;
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."set_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."similar_series"("p_series_id" "uuid", "p_limit" integer DEFAULT 12) RETURNS TABLE("series_id" "uuid", "score" real)
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public', 'extensions'
    AS $$
    WITH b AS (
        SELECT genre_tags AS g, theme, mood, reader FROM series_vectors WHERE series_id = p_series_id
    ), cand AS (
        SELECT v.series_id,
               1 - (v.theme  <=> b.theme)  AS c_theme,
               1 - (v.mood   <=> b.mood)   AS c_mood,
               1 - (v.reader <=> b.reader) AS c_reader
          FROM series_vectors v, b
         WHERE v.series_id <> p_series_id
           -- && で GIN インデックスを使って先に絞り、そのあと共通ジャンルの数を数える
           AND (cardinality(b.g) = 0 OR v.genre_tags && b.g)
           AND (cardinality(b.g) = 0
                OR (SELECT count(*) FROM unnest(v.genre_tags) t WHERE t = ANY (b.g)) >= least(2, cardinality(b.g)))
    ), ranked AS (
        SELECT series_id,
               percent_rank() OVER (ORDER BY c_theme)  AS p_theme,
               percent_rank() OVER (ORDER BY c_mood)   AS p_mood,
               percent_rank() OVER (ORDER BY c_reader) AS p_reader
          FROM cand
    )
    SELECT series_id,
           (p_theme + p_theme ^ 2 + p_mood + p_mood ^ 2 + p_reader + p_reader ^ 2)::real AS score
      FROM ranked
     ORDER BY score DESC, series_id
     LIMIT p_limit
$$;


ALTER FUNCTION "public"."similar_series"("p_series_id" "uuid", "p_limit" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_series_vectors"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'extensions'
    AS $$
BEGIN
    IF NEW.parent_series_id IS NULL
       AND NOT coalesce(NEW.is_special_edition, false)
       AND NEW.theme_embedding_1536 IS NOT NULL
       AND NEW.mood_embedding_1536 IS NOT NULL
       AND NEW.reader_embedding_1536 IS NOT NULL THEN
        INSERT INTO series_vectors (series_id, author, genre_tags, theme, mood, reader, updated_at)
        VALUES (NEW.id, NEW.author, coalesce(NEW.genre_tags, '{}'),
                NEW.theme_embedding_1536, NEW.mood_embedding_1536, NEW.reader_embedding_1536, now())
        ON CONFLICT (series_id) DO UPDATE SET
            author = EXCLUDED.author, genre_tags = EXCLUDED.genre_tags,
            theme = EXCLUDED.theme, mood = EXCLUDED.mood, reader = EXCLUDED.reader,
            updated_at = now();
    ELSE
        DELETE FROM series_vectors WHERE series_id = NEW.id;
    END IF;
    RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."sync_series_vectors"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_series_card_from_books"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    -- 本が別のシリーズに付け替えられたときは、元と先の両方の表紙を作り直す
    IF TG_OP IN ('UPDATE', 'DELETE') AND OLD.series_id IS NOT NULL THEN
        PERFORM refresh_series_card(OLD.series_id);
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.series_id IS NOT NULL
       AND (TG_OP = 'INSERT' OR NEW.series_id IS DISTINCT FROM OLD.series_id) THEN
        PERFORM refresh_series_card(NEW.series_id);
    END IF;
    RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."trg_series_card_from_books"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_series_card_from_series"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    PERFORM refresh_series_card(NEW.id);
    RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."trg_series_card_from_series"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trigger_set_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trigger_set_updated_at"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."bookmeter_links" (
    "isbn" "text" NOT NULL,
    "bookmeter_book_id" bigint,
    "resolution_method" "text",
    "resolved_at" timestamp with time zone DEFAULT "now"(),
    "registration_count" integer
);


ALTER TABLE "public"."bookmeter_links" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."enrich_queue" (
    "series_id" "uuid" NOT NULL,
    "due_at" timestamp with time zone NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "enrich_queue_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'done'::"text", 'failed'::"text"])))
);


ALTER TABLE "public"."enrich_queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."favorite_series" (
    "user_id" "uuid" NOT NULL,
    "series_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."favorite_series" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."openbd_test_books" (
    "isbn" "text" NOT NULL,
    "title" "text",
    "author" "text",
    "published_date" "date",
    "publisher" "text",
    "imprint" "text",
    "cover_image_url" "text",
    "description" "text",
    "raw" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "illustrator" "text",
    "contributors" "jsonb",
    "volume_number" integer,
    "series_id" "uuid",
    "volume_number_sub" integer,
    "attached_to_isbn" "text"
);


ALTER TABLE "public"."openbd_test_books" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."openbd_test_series" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "series_title" "text" NOT NULL,
    "author" "text" NOT NULL,
    "illustrator" "text",
    "contributors" "jsonb",
    "publisher" "text",
    "imprint" "text",
    "cover_image_url" "text",
    "description" "text",
    "volume_count" integer DEFAULT 0,
    "first_published_date" "date",
    "latest_published_date" "date",
    "synopsis" "text",
    "atmosphere_tags" "text"[],
    "genre_tags" "text"[],
    "sub_genre_tags" "text"[],
    "target_audience" "text",
    "raw" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "normalized_title" "text" NOT NULL,
    "is_series" boolean DEFAULT false NOT NULL,
    "parent_series_id" "uuid",
    "is_special_edition" boolean DEFAULT false NOT NULL,
    "comedy_score" smallint,
    "serious_score" smallint,
    "heartwarming_score" smallint,
    "bittersweet_score" smallint,
    "romantic_score" smallint,
    "uplifting_score" smallint,
    "popularity_score" smallint,
    "tagline" "text",
    "momentum_score" smallint,
    "momentum_reason" "text",
    "embedding_source" "text",
    "embedded_at" timestamp with time zone,
    "review_summary" "text",
    "review_summary_model" "text",
    "review_sources" "jsonb",
    "review_embedded_at" timestamp with time zone,
    "plot_text" "text",
    "cast_text" "text",
    "theme_text" "text",
    "mood_text" "text",
    "reader_text" "text",
    "review_aspect_text" "text",
    "aspect_source" "text",
    "aspect_built_at" timestamp with time zone,
    "theme_embedding_1536" "public"."vector"(1536),
    "mood_embedding_1536" "public"."vector"(1536),
    "reader_embedding_1536" "public"."vector"(1536),
    "x_hashtags" "text"[],
    "content_source" "text",
    "content_built_at" timestamp with time zone,
    CONSTRAINT "chk_bittersweet_range" CHECK ((("bittersweet_score" IS NULL) OR (("bittersweet_score" >= 0) AND ("bittersweet_score" <= 100)))),
    CONSTRAINT "chk_comedy_range" CHECK ((("comedy_score" IS NULL) OR (("comedy_score" >= 0) AND ("comedy_score" <= 100)))),
    CONSTRAINT "chk_heartwarming_range" CHECK ((("heartwarming_score" IS NULL) OR (("heartwarming_score" >= 0) AND ("heartwarming_score" <= 100)))),
    CONSTRAINT "chk_momentum_range" CHECK ((("momentum_score" IS NULL) OR (("momentum_score" >= 0) AND ("momentum_score" <= 100)))),
    CONSTRAINT "chk_popularity_range" CHECK ((("popularity_score" IS NULL) OR (("popularity_score" >= 0) AND ("popularity_score" <= 100)))),
    CONSTRAINT "chk_romantic_range" CHECK ((("romantic_score" IS NULL) OR (("romantic_score" >= 0) AND ("romantic_score" <= 100)))),
    CONSTRAINT "chk_serious_range" CHECK ((("serious_score" IS NULL) OR (("serious_score" >= 0) AND ("serious_score" <= 100)))),
    CONSTRAINT "chk_uplifting_range" CHECK ((("uplifting_score" IS NULL) OR (("uplifting_score" >= 0) AND ("uplifting_score" <= 100))))
);


ALTER TABLE "public"."openbd_test_series" OWNER TO "postgres";


COMMENT ON TABLE "public"."openbd_test_series" IS 'This is a duplicate of openbd_test_series';



COMMENT ON COLUMN "public"."openbd_test_series"."momentum_reason" IS 'momentum を高くした具体的な話題の根拠 (映画化/コミカライズ/セール/受賞/X バズ 等)。話題が無ければ NULL。';



CREATE TABLE IF NOT EXISTS "public"."openbd_test_series_before" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "series_title" "text" NOT NULL,
    "author" "text" NOT NULL,
    "illustrator" "text",
    "contributors" "jsonb",
    "publisher" "text",
    "imprint" "text",
    "cover_image_url" "text",
    "description" "text",
    "volume_count" integer DEFAULT 0,
    "first_published_date" "date",
    "latest_published_date" "date",
    "synopsis" "text",
    "atmosphere_tags" "text"[],
    "genre_tags" "text"[],
    "sub_genre_tags" "text"[],
    "target_audience" "text",
    "raw" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "normalized_title" "text" NOT NULL,
    "is_series" boolean DEFAULT false NOT NULL,
    "parent_series_id" "uuid",
    "is_special_edition" boolean DEFAULT false NOT NULL,
    "comedy_score" smallint,
    "serious_score" smallint,
    "heartwarming_score" smallint,
    "bittersweet_score" smallint,
    "romantic_score" smallint,
    "uplifting_score" smallint,
    "popularity_score" smallint,
    "tagline" "text",
    CONSTRAINT "chk_bittersweet_range" CHECK ((("bittersweet_score" IS NULL) OR (("bittersweet_score" >= 0) AND ("bittersweet_score" <= 100)))),
    CONSTRAINT "chk_comedy_range" CHECK ((("comedy_score" IS NULL) OR (("comedy_score" >= 0) AND ("comedy_score" <= 100)))),
    CONSTRAINT "chk_heartwarming_range" CHECK ((("heartwarming_score" IS NULL) OR (("heartwarming_score" >= 0) AND ("heartwarming_score" <= 100)))),
    CONSTRAINT "chk_popularity_range" CHECK ((("popularity_score" IS NULL) OR (("popularity_score" >= 0) AND ("popularity_score" <= 100)))),
    CONSTRAINT "chk_romantic_range" CHECK ((("romantic_score" IS NULL) OR (("romantic_score" >= 0) AND ("romantic_score" <= 100)))),
    CONSTRAINT "chk_serious_range" CHECK ((("serious_score" IS NULL) OR (("serious_score" >= 0) AND ("serious_score" <= 100)))),
    CONSTRAINT "chk_uplifting_range" CHECK ((("uplifting_score" IS NULL) OR (("uplifting_score" >= 0) AND ("uplifting_score" <= 100))))
);


ALTER TABLE "public"."openbd_test_series_before" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "display_name" "text",
    "bio" "text",
    "favorite_genres" "text"[],
    "favorite_atmospheres" "text"[],
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."read_series" (
    "user_id" "uuid" NOT NULL,
    "series_id" "uuid" NOT NULL,
    "rating" smallint,
    "finished_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "chk_rating_range" CHECK ((("rating" IS NULL) OR (("rating" >= 1) AND ("rating" <= 5))))
);


ALTER TABLE "public"."read_series" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."series" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "author" "text",
    "label" "text",
    "synopsis" "text",
    "atmosphere_tags" "text"[],
    "genre_tags" "text"[],
    "target_audience" "text",
    "cover_image_url" "text",
    "max_tweet_likes" integer DEFAULT 0,
    "is_trending" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "sub_genre_tags" "text"[]
);


ALTER TABLE "public"."series" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."series_cards" (
    "series_id" "uuid" NOT NULL,
    "series_title" "text" NOT NULL,
    "author" "text",
    "illustrator" "text",
    "imprint" "text",
    "volume_count" integer,
    "latest_published_date" "date",
    "popularity_score" integer,
    "genre_tags" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "atmosphere_tags" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "sub_genre_tags" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "cover_image_url" "text",
    "search_text" "text" DEFAULT ''::"text" NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "book_dates" "date"[] DEFAULT '{}'::"date"[] NOT NULL,
    "synopsis" "text"
);


ALTER TABLE "public"."series_cards" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."series_engagement" AS
SELECT
    NULL::"uuid" AS "series_id",
    NULL::"text" AS "title",
    NULL::"text" AS "author",
    NULL::"text"[] AS "atmosphere_tags",
    NULL::"text"[] AS "genre_tags",
    NULL::"text"[] AS "sub_genre_tags",
    NULL::"text" AS "synopsis",
    NULL::"text" AS "cover_image_url",
    NULL::boolean AS "is_trending",
    NULL::bigint AS "volume_count",
    NULL::"date" AS "latest_published_date",
    NULL::"date" AS "first_published_date",
    NULL::bigint AS "total_likes",
    NULL::integer AS "max_volume_likes";


ALTER VIEW "public"."series_engagement" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."series_enrichment" (
    "series_id" "uuid" NOT NULL,
    "x_genre" "text",
    "claude_tags" "text"[],
    "claude_intro" "text",
    "review_count_used" integer,
    "model" "text",
    "enriched_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "series_enrichment_x_genre_check" CHECK (("x_genre" = ANY (ARRAY['恋愛'::"text", 'アクション'::"text", '日常・サスペンス'::"text"])))
);


ALTER TABLE "public"."series_enrichment" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."series_neighbors" (
    "series_id" "uuid" NOT NULL,
    "kind" "text" NOT NULL,
    "rank" smallint NOT NULL,
    "neighbor_id" "uuid" NOT NULL,
    "score" real NOT NULL,
    "built_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "series_neighbors_kind_check" CHECK (("kind" = ANY (ARRAY['similar'::"text", 'near'::"text"]))),
    CONSTRAINT "series_neighbors_rank_check" CHECK (("rank" >= 1))
);


ALTER TABLE "public"."series_neighbors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."series_vectors" (
    "series_id" "uuid" NOT NULL,
    "author" "text",
    "genre_tags" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "theme" "public"."vector"(1536) NOT NULL,
    "mood" "public"."vector"(1536) NOT NULL,
    "reader" "public"."vector"(1536) NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."series_vectors" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tags" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "tag_type" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "is_ai_generated" boolean DEFAULT false NOT NULL,
    "usage_count" integer DEFAULT 0 NOT NULL,
    "first_seen_at" timestamp with time zone DEFAULT "now"(),
    "importance" smallint,
    "subcategory" "text",
    CONSTRAINT "tags_importance_check" CHECK ((("importance" IS NULL) OR (("importance" >= 1) AND ("importance" <= 3)))),
    CONSTRAINT "tags_subcategory_check" CHECK ((("subcategory" IS NULL) OR ("subcategory" = ANY (ARRAY['relationship'::"text", 'character'::"text", 'profession'::"text", 'setting'::"text", 'plot'::"text", 'tone'::"text", 'format'::"text", 'other'::"text"])))),
    CONSTRAINT "tags_tag_type_check" CHECK (("tag_type" = ANY (ARRAY['atmosphere'::"text", 'genre'::"text", 'sub_genre'::"text"])))
);


ALTER TABLE "public"."tags" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tweets" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tweet_id" "text" NOT NULL,
    "content" "text",
    "tweet_type" "text",
    "tweeted_at" timestamp with time zone,
    "volume_id" "uuid",
    "like_count" integer DEFAULT 0,
    "retweet_count" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tweets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."volumes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "series_id" "uuid" NOT NULL,
    "volume_title" "text" NOT NULL,
    "volume_number" integer,
    "published_date" "date",
    "cover_image_url" "text",
    "max_tweet_likes" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."volumes" OWNER TO "postgres";


ALTER TABLE ONLY "public"."bookmeter_links"
    ADD CONSTRAINT "bookmeter_links_pkey" PRIMARY KEY ("isbn");



ALTER TABLE ONLY "public"."enrich_queue"
    ADD CONSTRAINT "enrich_queue_pkey" PRIMARY KEY ("series_id");



ALTER TABLE ONLY "public"."favorite_series"
    ADD CONSTRAINT "favorite_series_pkey" PRIMARY KEY ("user_id", "series_id");



ALTER TABLE ONLY "public"."openbd_test_books"
    ADD CONSTRAINT "openbd_test_books_pkey" PRIMARY KEY ("isbn");



ALTER TABLE ONLY "public"."openbd_test_series"
    ADD CONSTRAINT "openbd_test_series_duplicate_normalized_title_author_key" UNIQUE ("normalized_title", "author");



ALTER TABLE ONLY "public"."openbd_test_series"
    ADD CONSTRAINT "openbd_test_series_duplicate_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."openbd_test_series_before"
    ADD CONSTRAINT "openbd_test_series_normalized_author_unique" UNIQUE ("normalized_title", "author");



ALTER TABLE ONLY "public"."openbd_test_series_before"
    ADD CONSTRAINT "openbd_test_series_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."read_series"
    ADD CONSTRAINT "read_series_pkey" PRIMARY KEY ("user_id", "series_id");



ALTER TABLE ONLY "public"."series_cards"
    ADD CONSTRAINT "series_cards_pkey" PRIMARY KEY ("series_id");



ALTER TABLE ONLY "public"."series_enrichment"
    ADD CONSTRAINT "series_enrichment_pkey" PRIMARY KEY ("series_id");



ALTER TABLE ONLY "public"."series_neighbors"
    ADD CONSTRAINT "series_neighbors_pkey" PRIMARY KEY ("series_id", "kind", "rank");



ALTER TABLE ONLY "public"."series"
    ADD CONSTRAINT "series_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."series"
    ADD CONSTRAINT "series_title_key" UNIQUE ("title");



ALTER TABLE ONLY "public"."series_vectors"
    ADD CONSTRAINT "series_vectors_pkey" PRIMARY KEY ("series_id");



ALTER TABLE ONLY "public"."tags"
    ADD CONSTRAINT "tags_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."tags"
    ADD CONSTRAINT "tags_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tweets"
    ADD CONSTRAINT "tweets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tweets"
    ADD CONSTRAINT "tweets_tweet_id_key" UNIQUE ("tweet_id");



ALTER TABLE ONLY "public"."volumes"
    ADD CONSTRAINT "volumes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."volumes"
    ADD CONSTRAINT "volumes_series_id_volume_title_key" UNIQUE ("series_id", "volume_title");



CREATE INDEX "idx_enrich_queue_due" ON "public"."enrich_queue" USING "btree" ("status", "due_at");



CREATE INDEX "idx_favorite_series_series" ON "public"."favorite_series" USING "btree" ("series_id");



CREATE INDEX "idx_favorite_series_user" ON "public"."favorite_series" USING "btree" ("user_id", "created_at" DESC);



CREATE INDEX "idx_openbd_test_books_attached_to" ON "public"."openbd_test_books" USING "btree" ("attached_to_isbn");



CREATE INDEX "idx_openbd_test_books_series_id" ON "public"."openbd_test_books" USING "btree" ("series_id");



CREATE INDEX "idx_openbd_test_books_series_vol" ON "public"."openbd_test_books" USING "btree" ("series_id", "volume_number");



CREATE INDEX "idx_openbd_test_books_vol_sub" ON "public"."openbd_test_books" USING "btree" ("series_id", "volume_number", "volume_number_sub");



CREATE INDEX "idx_openbd_test_contributors" ON "public"."openbd_test_books" USING "gin" ("contributors");



CREATE INDEX "idx_openbd_test_illustrator" ON "public"."openbd_test_books" USING "btree" ("illustrator");



CREATE INDEX "idx_openbd_test_imprint" ON "public"."openbd_test_books" USING "btree" ("imprint");



CREATE INDEX "idx_openbd_test_pubdate" ON "public"."openbd_test_books" USING "btree" ("published_date");



CREATE INDEX "idx_openbd_test_series_atmosphere" ON "public"."openbd_test_series_before" USING "gin" ("atmosphere_tags");



CREATE INDEX "idx_openbd_test_series_author" ON "public"."openbd_test_series_before" USING "btree" ("author");



CREATE INDEX "idx_openbd_test_series_comedy" ON "public"."openbd_test_series_before" USING "btree" ("comedy_score" DESC NULLS LAST);



CREATE INDEX "idx_openbd_test_series_contributors" ON "public"."openbd_test_series_before" USING "gin" ("contributors");



CREATE INDEX "idx_openbd_test_series_genre" ON "public"."openbd_test_series_before" USING "gin" ("genre_tags");



CREATE INDEX "idx_openbd_test_series_imprint" ON "public"."openbd_test_series_before" USING "btree" ("imprint");



CREATE INDEX "idx_openbd_test_series_is_series" ON "public"."openbd_test_series_before" USING "btree" ("is_series");



CREATE INDEX "idx_openbd_test_series_momentum" ON "public"."openbd_test_series" USING "btree" ("momentum_score" DESC NULLS LAST);



CREATE INDEX "idx_openbd_test_series_normalized" ON "public"."openbd_test_series_before" USING "btree" ("normalized_title");



CREATE INDEX "idx_openbd_test_series_parent" ON "public"."openbd_test_series_before" USING "btree" ("parent_series_id");



CREATE INDEX "idx_openbd_test_series_popularity" ON "public"."openbd_test_series_before" USING "btree" ("popularity_score" DESC NULLS LAST);



CREATE INDEX "idx_openbd_test_series_special" ON "public"."openbd_test_series_before" USING "btree" ("is_special_edition");



CREATE INDEX "idx_openbd_test_series_sub_genre" ON "public"."openbd_test_series_before" USING "gin" ("sub_genre_tags");



CREATE INDEX "idx_openbd_test_series_title" ON "public"."openbd_test_series_before" USING "btree" ("series_title");



CREATE INDEX "idx_openbd_test_series_uplifting" ON "public"."openbd_test_series_before" USING "btree" ("uplifting_score" DESC NULLS LAST);



CREATE INDEX "idx_profiles_atmospheres" ON "public"."profiles" USING "gin" ("favorite_atmospheres");



CREATE INDEX "idx_profiles_genres" ON "public"."profiles" USING "gin" ("favorite_genres");



CREATE INDEX "idx_read_series_user" ON "public"."read_series" USING "btree" ("user_id", "finished_at" DESC);



CREATE INDEX "idx_series_atmosphere" ON "public"."series" USING "gin" ("atmosphere_tags");



CREATE INDEX "idx_series_cards_author" ON "public"."series_cards" USING "btree" ("author");



CREATE INDEX "idx_series_cards_latest" ON "public"."series_cards" USING "btree" ("latest_published_date" DESC NULLS LAST);



CREATE INDEX "idx_series_cards_popularity" ON "public"."series_cards" USING "btree" ("popularity_score" DESC NULLS LAST);



CREATE INDEX "idx_series_cards_search" ON "public"."series_cards" USING "gin" ("search_text" "extensions"."gin_trgm_ops");



CREATE INDEX "idx_series_cards_tags" ON "public"."series_cards" USING "gin" (((("genre_tags" || "atmosphere_tags") || "sub_genre_tags")));



CREATE INDEX "idx_series_enrichment_x_genre" ON "public"."series_enrichment" USING "btree" ("x_genre");



CREATE INDEX "idx_series_genre" ON "public"."series" USING "gin" ("genre_tags");



CREATE INDEX "idx_series_neighbors_neighbor" ON "public"."series_neighbors" USING "btree" ("neighbor_id");



CREATE INDEX "idx_series_sub_genre" ON "public"."series" USING "gin" ("sub_genre_tags");



CREATE INDEX "idx_series_vectors_genre" ON "public"."series_vectors" USING "gin" ("genre_tags");



CREATE INDEX "idx_tags_ai_generated" ON "public"."tags" USING "btree" ("is_ai_generated");



CREATE INDEX "idx_tags_importance" ON "public"."tags" USING "btree" ("importance" DESC NULLS LAST);



CREATE INDEX "idx_tags_subcategory" ON "public"."tags" USING "btree" ("subcategory");



CREATE INDEX "idx_tags_type" ON "public"."tags" USING "btree" ("tag_type");



CREATE INDEX "idx_tags_usage_count" ON "public"."tags" USING "btree" ("usage_count" DESC);



CREATE INDEX "idx_tweets_tweeted_at" ON "public"."tweets" USING "btree" ("tweeted_at");



CREATE INDEX "idx_tweets_volume" ON "public"."tweets" USING "btree" ("volume_id");



CREATE INDEX "idx_volumes_published_date" ON "public"."volumes" USING "btree" ("published_date");



CREATE INDEX "idx_volumes_series" ON "public"."volumes" USING "btree" ("series_id");



CREATE INDEX "openbd_test_series_duplicate_atmosphere_tags_idx" ON "public"."openbd_test_series" USING "gin" ("atmosphere_tags");



CREATE INDEX "openbd_test_series_duplicate_author_idx" ON "public"."openbd_test_series" USING "btree" ("author");



CREATE INDEX "openbd_test_series_duplicate_comedy_score_idx" ON "public"."openbd_test_series" USING "btree" ("comedy_score" DESC NULLS LAST);



CREATE INDEX "openbd_test_series_duplicate_contributors_idx" ON "public"."openbd_test_series" USING "gin" ("contributors");



CREATE INDEX "openbd_test_series_duplicate_genre_tags_idx" ON "public"."openbd_test_series" USING "gin" ("genre_tags");



CREATE INDEX "openbd_test_series_duplicate_imprint_idx" ON "public"."openbd_test_series" USING "btree" ("imprint");



CREATE INDEX "openbd_test_series_duplicate_is_series_idx" ON "public"."openbd_test_series" USING "btree" ("is_series");



CREATE INDEX "openbd_test_series_duplicate_is_special_edition_idx" ON "public"."openbd_test_series" USING "btree" ("is_special_edition");



CREATE INDEX "openbd_test_series_duplicate_normalized_title_idx" ON "public"."openbd_test_series" USING "btree" ("normalized_title");



CREATE INDEX "openbd_test_series_duplicate_parent_series_id_idx" ON "public"."openbd_test_series" USING "btree" ("parent_series_id");



CREATE INDEX "openbd_test_series_duplicate_popularity_score_idx" ON "public"."openbd_test_series" USING "btree" ("popularity_score" DESC NULLS LAST);



CREATE INDEX "openbd_test_series_duplicate_series_title_idx" ON "public"."openbd_test_series" USING "btree" ("series_title");



CREATE INDEX "openbd_test_series_duplicate_sub_genre_tags_idx" ON "public"."openbd_test_series" USING "gin" ("sub_genre_tags");



CREATE INDEX "openbd_test_series_duplicate_uplifting_score_idx" ON "public"."openbd_test_series" USING "btree" ("uplifting_score" DESC NULLS LAST);



CREATE OR REPLACE VIEW "public"."series_engagement" AS
 SELECT "s"."id" AS "series_id",
    "s"."title",
    "s"."author",
    "s"."atmosphere_tags",
    "s"."genre_tags",
    "s"."sub_genre_tags",
    "s"."synopsis",
    "s"."cover_image_url",
    "s"."is_trending",
    "count"("v"."id") AS "volume_count",
    "max"("v"."published_date") AS "latest_published_date",
    "min"("v"."published_date") AS "first_published_date",
    COALESCE("sum"("v"."max_tweet_likes"), (0)::bigint) AS "total_likes",
    COALESCE("max"("v"."max_tweet_likes"), 0) AS "max_volume_likes"
   FROM ("public"."series" "s"
     LEFT JOIN "public"."volumes" "v" ON (("v"."series_id" = "s"."id")))
  GROUP BY "s"."id";



CREATE OR REPLACE TRIGGER "set_profiles_updated_at" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."trigger_set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_openbd_test_series_updated_at" BEFORE UPDATE ON "public"."openbd_test_series" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_series_updated_at" BEFORE UPDATE ON "public"."series" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



CREATE OR REPLACE TRIGGER "trg_sync_series_cards" AFTER INSERT OR UPDATE OF "series_title", "author", "illustrator", "imprint", "volume_count", "latest_published_date", "popularity_score", "genre_tags", "atmosphere_tags", "sub_genre_tags", "synopsis", "description", "cover_image_url", "parent_series_id", "is_special_edition" ON "public"."openbd_test_series" FOR EACH ROW EXECUTE FUNCTION "public"."trg_series_card_from_series"();



CREATE OR REPLACE TRIGGER "trg_sync_series_cards_books" AFTER INSERT OR DELETE OR UPDATE OF "series_id", "cover_image_url", "volume_number", "published_date" ON "public"."openbd_test_books" FOR EACH ROW EXECUTE FUNCTION "public"."trg_series_card_from_books"();



CREATE OR REPLACE TRIGGER "trg_sync_series_vectors" AFTER INSERT OR UPDATE OF "parent_series_id", "author", "genre_tags", "is_special_edition", "theme_embedding_1536", "mood_embedding_1536", "reader_embedding_1536" ON "public"."openbd_test_series" FOR EACH ROW EXECUTE FUNCTION "public"."sync_series_vectors"();



CREATE OR REPLACE TRIGGER "trg_tags_updated_at" BEFORE UPDATE ON "public"."tags" FOR EACH ROW EXECUTE FUNCTION "public"."set_updated_at"();



ALTER TABLE ONLY "public"."enrich_queue"
    ADD CONSTRAINT "enrich_queue_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."favorite_series"
    ADD CONSTRAINT "favorite_series_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."favorite_series"
    ADD CONSTRAINT "favorite_series_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."openbd_test_books"
    ADD CONSTRAINT "openbd_test_books_attached_to_isbn_fkey" FOREIGN KEY ("attached_to_isbn") REFERENCES "public"."openbd_test_books"("isbn") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."openbd_test_books"
    ADD CONSTRAINT "openbd_test_books_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."openbd_test_series"
    ADD CONSTRAINT "openbd_test_series_parent_series_id_fkey" FOREIGN KEY ("parent_series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."openbd_test_series_before"
    ADD CONSTRAINT "openbd_test_series_parent_series_id_fkey" FOREIGN KEY ("parent_series_id") REFERENCES "public"."openbd_test_series_before"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."read_series"
    ADD CONSTRAINT "read_series_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."read_series"
    ADD CONSTRAINT "read_series_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."series_cards"
    ADD CONSTRAINT "series_cards_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."series_enrichment"
    ADD CONSTRAINT "series_enrichment_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."series_neighbors"
    ADD CONSTRAINT "series_neighbors_neighbor_id_fkey" FOREIGN KEY ("neighbor_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."series_neighbors"
    ADD CONSTRAINT "series_neighbors_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."series_vectors"
    ADD CONSTRAINT "series_vectors_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."openbd_test_series"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tweets"
    ADD CONSTRAINT "tweets_volume_id_fkey" FOREIGN KEY ("volume_id") REFERENCES "public"."volumes"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."volumes"
    ADD CONSTRAINT "volumes_series_id_fkey" FOREIGN KEY ("series_id") REFERENCES "public"."series"("id") ON DELETE CASCADE;



ALTER TABLE "public"."bookmeter_links" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."enrich_queue" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."favorite_series" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "favorite_series self all" ON "public"."favorite_series" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "openbd test read" ON "public"."openbd_test_books" FOR SELECT USING (true);



ALTER TABLE "public"."openbd_test_books" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."openbd_test_series" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "openbd_test_series read" ON "public"."openbd_test_series_before" FOR SELECT USING (true);



ALTER TABLE "public"."openbd_test_series_before" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles insert self" ON "public"."profiles" FOR INSERT WITH CHECK (("auth"."uid"() = "id"));



CREATE POLICY "profiles read all" ON "public"."profiles" FOR SELECT USING (true);



CREATE POLICY "profiles update self" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id"));



ALTER TABLE "public"."read_series" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "read_series self all" ON "public"."read_series" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



ALTER TABLE "public"."series" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "series read" ON "public"."series" FOR SELECT USING (true);



ALTER TABLE "public"."series_cards" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "series_cards read" ON "public"."series_cards" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."series_enrichment" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."series_neighbors" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "series_neighbors read" ON "public"."series_neighbors" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."series_vectors" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "series_vectors read" ON "public"."series_vectors" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."tags" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tags read" ON "public"."tags" FOR SELECT USING (true);



ALTER TABLE "public"."tweets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tweets read" ON "public"."tweets" FOR SELECT USING (true);



ALTER TABLE "public"."volumes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "volumes read" ON "public"."volumes" FOR SELECT USING (true);





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";









GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_out"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_send"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_out"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_send"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_in"("cstring", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_out"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_recv"("internal", "oid", integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_send"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_typmod_in"("cstring"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(real[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(double precision[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(integer[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_halfvec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_sparsevec"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."array_to_vector"(numeric[], integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_float4"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_sparsevec"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_to_vector"("public"."halfvec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_halfvec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_to_vector"("public"."sparsevec", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_float4"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_halfvec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_to_sparsevec"("public"."vector", integer, boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector"("public"."vector", integer, boolean) TO "service_role";













































































































































































































































REVOKE ALL ON FUNCTION "public"."_like_escape"("p" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."_like_escape"("p" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."_like_escape"("p" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."_like_escape"("p" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."binary_quantize"("public"."vector") TO "service_role";



REVOKE ALL ON FUNCTION "public"."card_released_date"("p_book_dates" "date"[], "p_latest" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."card_released_date"("p_book_dates" "date"[], "p_latest" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."card_released_date"("p_book_dates" "date"[], "p_latest" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."card_released_date"("p_book_dates" "date"[], "p_latest" "date") TO "service_role";



REVOKE ALL ON FUNCTION "public"."card_visible"("p_book_dates" "date"[], "p_latest" "date") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."card_visible"("p_book_dates" "date"[], "p_latest" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."card_visible"("p_book_dates" "date"[], "p_latest" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."card_visible"("p_book_dates" "date"[], "p_latest" "date") TO "service_role";



REVOKE ALL ON FUNCTION "public"."cards_by_ids"("p_ids" "uuid"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."cards_by_ids"("p_ids" "uuid"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."cards_by_ids"("p_ids" "uuid"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."cards_by_ids"("p_ids" "uuid"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."cosine_distance"("public"."vector", "public"."vector") TO "service_role";



REVOKE ALL ON FUNCTION "public"."facet_counts"("p_q" "text", "p_author" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."facet_counts"("p_q" "text", "p_author" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."facet_counts"("p_q" "text", "p_author" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."facet_counts"("p_q" "text", "p_author" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_accum"(double precision[], "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_add"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_cmp"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_concat"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_eq"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ge"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_gt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_l2_squared_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_le"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_lt"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_mul"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_ne"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_negative_inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_spherical_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."halfvec_sub"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."hamming_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnsw_sparsevec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."hnswhandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_bit_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflat_halfvec_support"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "postgres";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "anon";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "authenticated";
GRANT ALL ON FUNCTION "public"."ivfflathandler"("internal") TO "service_role";



GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "postgres";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "anon";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "authenticated";
GRANT ALL ON FUNCTION "public"."jaccard_distance"(bit, bit) TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l1_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."halfvec", "public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_norm"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."l2_normalize"("public"."vector") TO "service_role";



REVOKE ALL ON FUNCTION "public"."recent_releases"("p_days" integer, "p_min" integer, "p_fallback" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."recent_releases"("p_days" integer, "p_min" integer, "p_fallback" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."recent_releases"("p_days" integer, "p_min" integer, "p_fallback" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."recent_releases"("p_days" integer, "p_min" integer, "p_fallback" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."recommend_for_me"("p_limit" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."recommend_for_me"("p_limit" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."recommend_for_me"("p_limit" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."recommend_for_me"("p_limit" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."recommend_series"("p_series_ids" "uuid"[], "p_limit" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."recommend_series"("p_series_ids" "uuid"[], "p_limit" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."recommend_series"("p_series_ids" "uuid"[], "p_limit" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."recommend_series"("p_series_ids" "uuid"[], "p_limit" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."refresh_series_card"("p_series_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."refresh_series_card"("p_series_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."search_series"("p_q" "text", "p_genres" "text"[], "p_atmospheres" "text"[], "p_sub_genres" "text"[], "p_tag_mode" "text", "p_author" "text", "p_sort" "text", "p_limit" integer, "p_offset" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."search_series"("p_q" "text", "p_genres" "text"[], "p_atmospheres" "text"[], "p_sub_genres" "text"[], "p_tag_mode" "text", "p_author" "text", "p_sort" "text", "p_limit" integer, "p_offset" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."search_series"("p_q" "text", "p_genres" "text"[], "p_atmospheres" "text"[], "p_sub_genres" "text"[], "p_tag_mode" "text", "p_author" "text", "p_sort" "text", "p_limit" integer, "p_offset" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."search_series"("p_q" "text", "p_genres" "text"[], "p_atmospheres" "text"[], "p_sub_genres" "text"[], "p_tag_mode" "text", "p_author" "text", "p_sort" "text", "p_limit" integer, "p_offset" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_updated_at"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."similar_series"("p_series_id" "uuid", "p_limit" integer) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."similar_series"("p_series_id" "uuid", "p_limit" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."similar_series"("p_series_id" "uuid", "p_limit" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."similar_series"("p_series_id" "uuid", "p_limit" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_cmp"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_eq"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ge"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_gt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_l2_squared_distance"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_le"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_lt"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_ne"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "anon";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sparsevec_negative_inner_product"("public"."sparsevec", "public"."sparsevec") TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."halfvec", integer, integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "postgres";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "anon";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."subvector"("public"."vector", integer, integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."sync_series_vectors"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."sync_series_vectors"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."trg_series_card_from_books"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."trg_series_card_from_books"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."trg_series_card_from_series"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."trg_series_card_from_series"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trigger_set_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."trigger_set_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trigger_set_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_accum"(double precision[], "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_add"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_avg"(double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_cmp"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "anon";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_combine"(double precision[], double precision[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_concat"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_dims"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_eq"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ge"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_gt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_l2_squared_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_le"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_lt"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_mul"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_ne"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_negative_inner_product"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_norm"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_spherical_distance"("public"."vector", "public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."vector_sub"("public"."vector", "public"."vector") TO "service_role";












GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."avg"("public"."vector") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."halfvec") TO "service_role";



GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "postgres";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "anon";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "authenticated";
GRANT ALL ON FUNCTION "public"."sum"("public"."vector") TO "service_role";









GRANT ALL ON TABLE "public"."bookmeter_links" TO "anon";
GRANT ALL ON TABLE "public"."bookmeter_links" TO "authenticated";
GRANT ALL ON TABLE "public"."bookmeter_links" TO "service_role";



GRANT ALL ON TABLE "public"."enrich_queue" TO "anon";
GRANT ALL ON TABLE "public"."enrich_queue" TO "authenticated";
GRANT ALL ON TABLE "public"."enrich_queue" TO "service_role";



GRANT ALL ON TABLE "public"."favorite_series" TO "anon";
GRANT ALL ON TABLE "public"."favorite_series" TO "authenticated";
GRANT ALL ON TABLE "public"."favorite_series" TO "service_role";



GRANT ALL ON TABLE "public"."openbd_test_books" TO "anon";
GRANT ALL ON TABLE "public"."openbd_test_books" TO "authenticated";
GRANT ALL ON TABLE "public"."openbd_test_books" TO "service_role";



GRANT ALL ON TABLE "public"."openbd_test_series" TO "anon";
GRANT ALL ON TABLE "public"."openbd_test_series" TO "authenticated";
GRANT ALL ON TABLE "public"."openbd_test_series" TO "service_role";



GRANT ALL ON TABLE "public"."openbd_test_series_before" TO "anon";
GRANT ALL ON TABLE "public"."openbd_test_series_before" TO "authenticated";
GRANT ALL ON TABLE "public"."openbd_test_series_before" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."read_series" TO "anon";
GRANT ALL ON TABLE "public"."read_series" TO "authenticated";
GRANT ALL ON TABLE "public"."read_series" TO "service_role";



GRANT ALL ON TABLE "public"."series" TO "anon";
GRANT ALL ON TABLE "public"."series" TO "authenticated";
GRANT ALL ON TABLE "public"."series" TO "service_role";



GRANT ALL ON TABLE "public"."series_cards" TO "service_role";
GRANT SELECT ON TABLE "public"."series_cards" TO "anon";
GRANT SELECT ON TABLE "public"."series_cards" TO "authenticated";



GRANT ALL ON TABLE "public"."series_engagement" TO "anon";
GRANT ALL ON TABLE "public"."series_engagement" TO "authenticated";
GRANT ALL ON TABLE "public"."series_engagement" TO "service_role";



GRANT ALL ON TABLE "public"."series_enrichment" TO "anon";
GRANT ALL ON TABLE "public"."series_enrichment" TO "authenticated";
GRANT ALL ON TABLE "public"."series_enrichment" TO "service_role";



GRANT ALL ON TABLE "public"."series_neighbors" TO "service_role";
GRANT SELECT ON TABLE "public"."series_neighbors" TO "anon";
GRANT SELECT ON TABLE "public"."series_neighbors" TO "authenticated";



GRANT ALL ON TABLE "public"."series_vectors" TO "service_role";
GRANT SELECT ON TABLE "public"."series_vectors" TO "anon";
GRANT SELECT ON TABLE "public"."series_vectors" TO "authenticated";



GRANT ALL ON TABLE "public"."tags" TO "anon";
GRANT ALL ON TABLE "public"."tags" TO "authenticated";
GRANT ALL ON TABLE "public"."tags" TO "service_role";



GRANT ALL ON TABLE "public"."tweets" TO "anon";
GRANT ALL ON TABLE "public"."tweets" TO "authenticated";
GRANT ALL ON TABLE "public"."tweets" TO "service_role";



GRANT ALL ON TABLE "public"."volumes" TO "anon";
GRANT ALL ON TABLE "public"."volumes" TO "authenticated";
GRANT ALL ON TABLE "public"."volumes" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































