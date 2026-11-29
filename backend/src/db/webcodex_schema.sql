--
-- PostgreSQL database dump
--

\restrict Ohak2c8O4yb0VmTaY9gyMfdern2JrWqYhXQQWI9zDvYOzwfuehKH18eALj98xRh

-- Dumped from database version 18.2
-- Dumped by pg_dump version 18.2

-- Started on 2026-11-29 20:48:28

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 8 (class 2615 OID 17019)
-- Name: auth; Type: SCHEMA; Schema: -; Owner: postgres
--

CREATE SCHEMA auth;


ALTER SCHEMA auth OWNER TO postgres;

--
-- TOC entry 3 (class 3079 OID 17125)
-- Name: pg_trgm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;


--
-- TOC entry 5437 (class 0 OID 0)
-- Dependencies: 3
-- Name: EXTENSION pg_trgm; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION pg_trgm IS 'text similarity measurement and index searching based on trigrams';


--
-- TOC entry 2 (class 3079 OID 17008)
-- Name: uuid-ossp; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;


--
-- TOC entry 5438 (class 0 OID 0)
-- Dependencies: 2
-- Name: EXTENSION "uuid-ossp"; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION "uuid-ossp" IS 'generate universally unique identifiers (UUIDs)';


--
-- TOC entry 249 (class 1255 OID 17001)
-- Name: prevent_published_snapshot_changes(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.prevent_published_snapshot_changes() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  RAISE EXCEPTION 'Published snapshots are immutable. Create a new version instead.';
END;
$$;


ALTER FUNCTION public.prevent_published_snapshot_changes() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 243 (class 1259 OID 17058)
-- Name: account; Type: TABLE; Schema: auth; Owner: postgres
--

CREATE TABLE auth.account (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "providerId" text NOT NULL,
    "userId" text NOT NULL,
    "accessToken" text,
    "refreshToken" text,
    "idToken" text,
    "accessTokenExpiresAt" timestamp with time zone,
    "refreshTokenExpiresAt" timestamp with time zone,
    scope text,
    password text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL
);


ALTER TABLE auth.account OWNER TO postgres;

--
-- TOC entry 242 (class 1259 OID 17037)
-- Name: session; Type: TABLE; Schema: auth; Owner: postgres
--

CREATE TABLE auth.session (
    id text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    token text NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "userId" text NOT NULL
);


ALTER TABLE auth.session OWNER TO postgres;

--
-- TOC entry 241 (class 1259 OID 17020)
-- Name: user; Type: TABLE; Schema: auth; Owner: postgres
--

CREATE TABLE auth."user" (
    id text NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    "emailVerified" boolean NOT NULL,
    image text,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE auth."user" OWNER TO postgres;

--
-- TOC entry 244 (class 1259 OID 17077)
-- Name: verification; Type: TABLE; Schema: auth; Owner: postgres
--

CREATE TABLE auth.verification (
    id text NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    "expiresAt" timestamp with time zone NOT NULL,
    "createdAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE auth.verification OWNER TO postgres;

--
-- TOC entry 231 (class 1259 OID 16747)
-- Name: answer_option_versions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.answer_option_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question_version_id uuid NOT NULL,
    content text NOT NULL,
    is_correct boolean NOT NULL,
    "position" integer NOT NULL,
    CONSTRAINT answer_option_versions_content_check CHECK ((length(btrim(content)) > 0)),
    CONSTRAINT answer_option_versions_position_check CHECK (("position" >= 0))
);


ALTER TABLE public.answer_option_versions OWNER TO postgres;

--
-- TOC entry 234 (class 1259 OID 16822)
-- Name: article_quizzes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.article_quizzes (
    article_id uuid NOT NULL,
    quiz_id uuid NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    CONSTRAINT article_quizzes_position_check CHECK (("position" >= 0))
);


ALTER TABLE public.article_quizzes OWNER TO postgres;

--
-- TOC entry 246 (class 1259 OID 17206)
-- Name: article_search_dictionary; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.article_search_dictionary (
    word text NOT NULL,
    document_count integer DEFAULT 0 NOT NULL
);


ALTER TABLE public.article_search_dictionary OWNER TO postgres;

--
-- TOC entry 245 (class 1259 OID 17095)
-- Name: article_search_index; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.article_search_index (
    article_id uuid NOT NULL,
    title text NOT NULL,
    summary text DEFAULT ''::text NOT NULL,
    body_text text DEFAULT ''::text NOT NULL,
    search_vector tsvector GENERATED ALWAYS AS ((((setweight(to_tsvector('russian'::regconfig, title), 'A'::"char") || setweight(to_tsvector('russian'::regconfig, summary), 'B'::"char")) || setweight(to_tsvector('russian'::regconfig, body_text), 'C'::"char")) || setweight(to_tsvector('simple'::regconfig, ((((title || ' '::text) || summary) || ' '::text) || body_text)), 'D'::"char"))) STORED,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.article_search_index OWNER TO postgres;

--
-- TOC entry 226 (class 1259 OID 16634)
-- Name: articles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chapter_id uuid NOT NULL,
    slug character varying(120) NOT NULL,
    title character varying(240) NOT NULL,
    summary text,
    content_path text NOT NULL,
    content_revision character varying(100),
    "position" integer DEFAULT 0 NOT NULL,
    estimated_read_minutes smallint,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT articles_content_path_check CHECK ((length(btrim(content_path)) > 0)),
    CONSTRAINT articles_estimated_read_minutes_check CHECK ((estimated_read_minutes > 0)),
    CONSTRAINT articles_position_check CHECK (("position" >= 0)),
    CONSTRAINT articles_slug_check CHECK ((length(btrim((slug)::text)) > 0)),
    CONSTRAINT articles_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


ALTER TABLE public.articles OWNER TO postgres;

--
-- TOC entry 238 (class 1259 OID 16928)
-- Name: attempt_answer_options; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.attempt_answer_options (
    attempt_answer_id uuid NOT NULL,
    question_version_id uuid NOT NULL,
    answer_option_version_id uuid NOT NULL
);


ALTER TABLE public.attempt_answer_options OWNER TO postgres;

--
-- TOC entry 237 (class 1259 OID 16900)
-- Name: attempt_answers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.attempt_answers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    attempt_id uuid NOT NULL,
    quiz_version_id uuid NOT NULL,
    question_version_id uuid NOT NULL,
    is_correct boolean,
    awarded_points numeric(8,2),
    answered_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT attempt_answers_awarded_points_check CHECK ((awarded_points >= (0)::numeric)),
    CONSTRAINT attempt_answers_check CHECK ((((is_correct IS NULL) AND (awarded_points IS NULL)) OR ((is_correct IS NOT NULL) AND (awarded_points IS NOT NULL))))
);


ALTER TABLE public.attempt_answers OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 16605)
-- Name: chapters; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.chapters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    section_id uuid NOT NULL,
    parent_id uuid,
    slug character varying(120) NOT NULL,
    title character varying(240) NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    CONSTRAINT chapters_check CHECK ((parent_id IS DISTINCT FROM id)),
    CONSTRAINT chapters_position_check CHECK (("position" >= 0)),
    CONSTRAINT chapters_slug_check CHECK ((length(btrim((slug)::text)) > 0))
);


ALTER TABLE public.chapters OWNER TO postgres;

--
-- TOC entry 239 (class 1259 OID 16946)
-- Name: favorite_articles; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.favorite_articles (
    user_id uuid NOT NULL,
    article_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.favorite_articles OWNER TO postgres;

--
-- TOC entry 240 (class 1259 OID 16965)
-- Name: favorite_quizzes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.favorite_quizzes (
    user_id uuid NOT NULL,
    quiz_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


ALTER TABLE public.favorite_quizzes OWNER TO postgres;

--
-- TOC entry 248 (class 1259 OID 17265)
-- Name: practical_ai_events; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.practical_ai_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    task_id text NOT NULL,
    task_version integer NOT NULL,
    kind text DEFAULT 'hint'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT practical_ai_events_kind_check CHECK ((kind = 'hint'::text)),
    CONSTRAINT practical_ai_events_task_version_check CHECK ((task_version > 0))
);


ALTER TABLE public.practical_ai_events OWNER TO postgres;

--
-- TOC entry 247 (class 1259 OID 17228)
-- Name: practical_attempts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.practical_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    task_id text NOT NULL,
    task_version integer NOT NULL,
    status text DEFAULT 'checking'::text NOT NULL,
    submitted_files jsonb NOT NULL,
    checks jsonb DEFAULT '[]'::jsonb NOT NULL,
    code_sha256 character(64) NOT NULL,
    hints_used integer DEFAULT 0 NOT NULL,
    ai_report text,
    ai_status text DEFAULT 'pending'::text NOT NULL,
    submitted_at timestamp with time zone DEFAULT now() NOT NULL,
    checked_at timestamp with time zone,
    CONSTRAINT practical_attempts_ai_status_check CHECK ((ai_status = ANY (ARRAY['pending'::text, 'ready'::text, 'unavailable'::text, 'failed'::text]))),
    CONSTRAINT practical_attempts_checks_check CHECK ((jsonb_typeof(checks) = 'array'::text)),
    CONSTRAINT practical_attempts_hints_used_check CHECK ((hints_used >= 0)),
    CONSTRAINT practical_attempts_status_check CHECK ((status = ANY (ARRAY['checking'::text, 'passed'::text, 'failed'::text, 'error'::text]))),
    CONSTRAINT practical_attempts_submitted_files_check CHECK ((jsonb_typeof(submitted_files) = 'object'::text)),
    CONSTRAINT practical_attempts_task_version_check CHECK ((task_version > 0))
);


ALTER TABLE public.practical_attempts OWNER TO postgres;

--
-- TOC entry 230 (class 1259 OID 16720)
-- Name: question_versions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.question_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question_id uuid NOT NULL,
    version_number integer NOT NULL,
    question_type character varying(20) NOT NULL,
    content text NOT NULL,
    explanation text,
    difficulty smallint NOT NULL,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT question_versions_content_check CHECK ((length(btrim(content)) > 0)),
    CONSTRAINT question_versions_difficulty_check CHECK (((difficulty >= 1) AND (difficulty <= 3))),
    CONSTRAINT question_versions_question_type_check CHECK (((question_type)::text = ANY ((ARRAY['single_choice'::character varying, 'multiple_choice'::character varying, 'true_false'::character varying])::text[]))),
    CONSTRAINT question_versions_version_number_check CHECK ((version_number > 0))
);


ALTER TABLE public.question_versions OWNER TO postgres;

--
-- TOC entry 229 (class 1259 OID 16706)
-- Name: questions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT questions_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


ALTER TABLE public.questions OWNER TO postgres;

--
-- TOC entry 236 (class 1259 OID 16868)
-- Name: quiz_attempts; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.quiz_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    quiz_version_id uuid NOT NULL,
    status character varying(20) DEFAULT 'in_progress'::character varying NOT NULL,
    score numeric(10,2),
    max_score numeric(10,2),
    score_percent numeric(5,2),
    is_passed boolean,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    CONSTRAINT quiz_attempts_check CHECK (((score IS NULL) OR (max_score IS NULL) OR (score <= max_score))),
    CONSTRAINT quiz_attempts_check1 CHECK (((((status)::text = 'completed'::text) AND (completed_at IS NOT NULL) AND (score IS NOT NULL) AND (max_score IS NOT NULL) AND (score_percent IS NOT NULL) AND (is_passed IS NOT NULL)) OR (((status)::text <> 'completed'::text) AND (completed_at IS NULL) AND (score IS NULL) AND (max_score IS NULL) AND (score_percent IS NULL) AND (is_passed IS NULL)))),
    CONSTRAINT quiz_attempts_check2 CHECK (((completed_at IS NULL) OR (completed_at >= started_at))),
    CONSTRAINT quiz_attempts_max_score_check CHECK (((max_score IS NULL) OR (max_score > (0)::numeric))),
    CONSTRAINT quiz_attempts_score_check CHECK (((score IS NULL) OR (score >= (0)::numeric))),
    CONSTRAINT quiz_attempts_score_percent_check CHECK (((score_percent IS NULL) OR ((score_percent >= (0)::numeric) AND (score_percent <= (100)::numeric)))),
    CONSTRAINT quiz_attempts_status_check CHECK (((status)::text = ANY ((ARRAY['in_progress'::character varying, 'completed'::character varying, 'abandoned'::character varying])::text[])))
);


ALTER TABLE public.quiz_attempts OWNER TO postgres;

--
-- TOC entry 227 (class 1259 OID 16669)
-- Name: quiz_categories; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.quiz_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(120) NOT NULL,
    name character varying(200) NOT NULL,
    description text
);


ALTER TABLE public.quiz_categories OWNER TO postgres;

--
-- TOC entry 233 (class 1259 OID 16798)
-- Name: quiz_version_questions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.quiz_version_questions (
    quiz_version_id uuid NOT NULL,
    question_version_id uuid NOT NULL,
    "position" integer NOT NULL,
    points numeric(8,2) DEFAULT 1 NOT NULL,
    CONSTRAINT quiz_version_questions_points_check CHECK ((points > (0)::numeric)),
    CONSTRAINT quiz_version_questions_position_check CHECK (("position" >= 0))
);


ALTER TABLE public.quiz_version_questions OWNER TO postgres;

--
-- TOC entry 232 (class 1259 OID 16771)
-- Name: quiz_versions; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.quiz_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quiz_id uuid NOT NULL,
    version_number integer NOT NULL,
    passing_score numeric(5,2) DEFAULT 70 NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    published_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quiz_versions_passing_score_check CHECK (((passing_score >= (0)::numeric) AND (passing_score <= (100)::numeric))),
    CONSTRAINT quiz_versions_settings_check CHECK ((jsonb_typeof(settings) = 'object'::text)),
    CONSTRAINT quiz_versions_version_number_check CHECK ((version_number > 0))
);


ALTER TABLE public.quiz_versions OWNER TO postgres;

--
-- TOC entry 228 (class 1259 OID 16682)
-- Name: quizzes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.quizzes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(240) NOT NULL,
    description text,
    category_id uuid,
    difficulty smallint NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quizzes_difficulty_check CHECK (((difficulty >= 1) AND (difficulty <= 3))),
    CONSTRAINT quizzes_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'published'::character varying, 'archived'::character varying])::text[])))
);


ALTER TABLE public.quizzes OWNER TO postgres;

--
-- TOC entry 224 (class 1259 OID 16582)
-- Name: sections; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.sections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    volume_id uuid NOT NULL,
    slug character varying(120) NOT NULL,
    title character varying(240) NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    CONSTRAINT sections_position_check CHECK (("position" >= 0)),
    CONSTRAINT sections_slug_check CHECK ((length(btrim((slug)::text)) > 0))
);


ALTER TABLE public.sections OWNER TO postgres;

--
-- TOC entry 235 (class 1259 OID 16842)
-- Name: user_article_progress; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.user_article_progress (
    user_id uuid NOT NULL,
    article_id uuid NOT NULL,
    status character varying(20) DEFAULT 'in_progress'::character varying NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    last_viewed_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    last_anchor character varying(240),
    CONSTRAINT user_article_progress_check CHECK (((((status)::text = 'completed'::text) AND (completed_at IS NOT NULL)) OR (((status)::text = 'in_progress'::text) AND (completed_at IS NULL)))),
    CONSTRAINT user_article_progress_check1 CHECK (((completed_at IS NULL) OR (completed_at >= started_at))),
    CONSTRAINT user_article_progress_status_check CHECK (((status)::text = ANY ((ARRAY['in_progress'::character varying, 'completed'::character varying])::text[])))
);


ALTER TABLE public.user_article_progress OWNER TO postgres;

--
-- TOC entry 222 (class 1259 OID 16543)
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    auth_provider text DEFAULT 'yandex'::text NOT NULL,
    auth_subject text NOT NULL,
    display_name character varying(160),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    self_assessed_grade character varying(20),
    web_specialization character varying(30),
    onboarding_completed_at timestamp with time zone,
    CONSTRAINT users_auth_provider_check CHECK ((auth_provider = 'yandex'::text)),
    CONSTRAINT users_auth_subject_check CHECK ((length(btrim(auth_subject)) > 0)),
    CONSTRAINT users_onboarding_consistency CHECK ((((self_assessed_grade IS NULL) AND (web_specialization IS NULL) AND (onboarding_completed_at IS NULL)) OR ((self_assessed_grade IS NOT NULL) AND (web_specialization IS NOT NULL) AND (onboarding_completed_at IS NOT NULL)))),
    CONSTRAINT users_self_assessed_grade_allowed CHECK (((self_assessed_grade IS NULL) OR ((self_assessed_grade)::text = ANY ((ARRAY['no_experience'::character varying, 'beginner'::character varying, 'middle'::character varying, 'senior'::character varying])::text[])))),
    CONSTRAINT users_web_specialization_allowed CHECK (((web_specialization IS NULL) OR ((web_specialization)::text = ANY ((ARRAY['undecided'::character varying, 'frontend'::character varying, 'backend'::character varying, 'fullstack'::character varying])::text[]))))
);


ALTER TABLE public.users OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 16563)
-- Name: volumes; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.volumes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug character varying(120) NOT NULL,
    title character varying(240) NOT NULL,
    description text,
    "position" integer DEFAULT 0 NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    CONSTRAINT volumes_position_check CHECK (("position" >= 0)),
    CONSTRAINT volumes_slug_check CHECK ((length(btrim((slug)::text)) > 0))
);


ALTER TABLE public.volumes OWNER TO postgres;

--
-- TOC entry 5234 (class 2606 OID 17071)
-- Name: account account_pkey; Type: CONSTRAINT; Schema: auth; Owner: postgres
--

ALTER TABLE ONLY auth.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (id);


--
-- TOC entry 5229 (class 2606 OID 17050)
-- Name: session session_pkey; Type: CONSTRAINT; Schema: auth; Owner: postgres
--

ALTER TABLE ONLY auth.session
    ADD CONSTRAINT session_pkey PRIMARY KEY (id);


--
-- TOC entry 5231 (class 2606 OID 17052)
-- Name: session session_token_key; Type: CONSTRAINT; Schema: auth; Owner: postgres
--

ALTER TABLE ONLY auth.session
    ADD CONSTRAINT session_token_key UNIQUE (token);


--
-- TOC entry 5225 (class 2606 OID 17036)
-- Name: user user_email_key; Type: CONSTRAINT; Schema: auth; Owner: postgres
--

ALTER TABLE ONLY auth."user"
    ADD CONSTRAINT user_email_key UNIQUE (email);


--
-- TOC entry 5227 (class 2606 OID 17034)
-- Name: user user_pkey; Type: CONSTRAINT; Schema: auth; Owner: postgres
--

ALTER TABLE ONLY auth."user"
    ADD CONSTRAINT user_pkey PRIMARY KEY (id);


--
-- TOC entry 5238 (class 2606 OID 17091)
-- Name: verification verification_pkey; Type: CONSTRAINT; Schema: auth; Owner: postgres
--

ALTER TABLE ONLY auth.verification
    ADD CONSTRAINT verification_pkey PRIMARY KEY (id);


--
-- TOC entry 5179 (class 2606 OID 16761)
-- Name: answer_option_versions answer_option_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.answer_option_versions
    ADD CONSTRAINT answer_option_versions_pkey PRIMARY KEY (id);


--
-- TOC entry 5181 (class 2606 OID 16763)
-- Name: answer_option_versions answer_option_versions_question_version_id_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.answer_option_versions
    ADD CONSTRAINT answer_option_versions_question_version_id_id_key UNIQUE (question_version_id, id);


--
-- TOC entry 5183 (class 2606 OID 16765)
-- Name: answer_option_versions answer_option_versions_question_version_id_position_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.answer_option_versions
    ADD CONSTRAINT answer_option_versions_question_version_id_position_key UNIQUE (question_version_id, "position");


--
-- TOC entry 5196 (class 2606 OID 16831)
-- Name: article_quizzes article_quizzes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.article_quizzes
    ADD CONSTRAINT article_quizzes_pkey PRIMARY KEY (article_id, quiz_id);


--
-- TOC entry 5243 (class 2606 OID 17215)
-- Name: article_search_dictionary article_search_dictionary_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.article_search_dictionary
    ADD CONSTRAINT article_search_dictionary_pkey PRIMARY KEY (word);


--
-- TOC entry 5240 (class 2606 OID 17110)
-- Name: article_search_index article_search_index_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.article_search_index
    ADD CONSTRAINT article_search_index_pkey PRIMARY KEY (article_id);


--
-- TOC entry 5158 (class 2606 OID 16663)
-- Name: articles articles_chapter_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_chapter_id_slug_key UNIQUE (chapter_id, slug);


--
-- TOC entry 5160 (class 2606 OID 16661)
-- Name: articles articles_content_path_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_content_path_key UNIQUE (content_path);


--
-- TOC entry 5162 (class 2606 OID 16659)
-- Name: articles articles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_pkey PRIMARY KEY (id);


--
-- TOC entry 5216 (class 2606 OID 16935)
-- Name: attempt_answer_options attempt_answer_options_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attempt_answer_options
    ADD CONSTRAINT attempt_answer_options_pkey PRIMARY KEY (attempt_answer_id, answer_option_version_id);


--
-- TOC entry 5208 (class 2606 OID 16915)
-- Name: attempt_answers attempt_answers_attempt_id_question_version_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_attempt_id_question_version_id_key UNIQUE (attempt_id, question_version_id);


--
-- TOC entry 5210 (class 2606 OID 16917)
-- Name: attempt_answers attempt_answers_id_question_version_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_id_question_version_id_key UNIQUE (id, question_version_id);


--
-- TOC entry 5212 (class 2606 OID 16913)
-- Name: attempt_answers attempt_answers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_pkey PRIMARY KEY (id);


--
-- TOC entry 5151 (class 2606 OID 16621)
-- Name: chapters chapters_id_section_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chapters
    ADD CONSTRAINT chapters_id_section_id_key UNIQUE (id, section_id);


--
-- TOC entry 5153 (class 2606 OID 16619)
-- Name: chapters chapters_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chapters
    ADD CONSTRAINT chapters_pkey PRIMARY KEY (id);


--
-- TOC entry 5155 (class 2606 OID 16623)
-- Name: chapters chapters_section_id_parent_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chapters
    ADD CONSTRAINT chapters_section_id_parent_id_slug_key UNIQUE NULLS NOT DISTINCT (section_id, parent_id, slug);


--
-- TOC entry 5219 (class 2606 OID 16954)
-- Name: favorite_articles favorite_articles_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorite_articles
    ADD CONSTRAINT favorite_articles_pkey PRIMARY KEY (user_id, article_id);


--
-- TOC entry 5222 (class 2606 OID 16973)
-- Name: favorite_quizzes favorite_quizzes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorite_quizzes
    ADD CONSTRAINT favorite_quizzes_pkey PRIMARY KEY (user_id, quiz_id);


--
-- TOC entry 5251 (class 2606 OID 17282)
-- Name: practical_ai_events practical_ai_events_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.practical_ai_events
    ADD CONSTRAINT practical_ai_events_pkey PRIMARY KEY (id);


--
-- TOC entry 5248 (class 2606 OID 17257)
-- Name: practical_attempts practical_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.practical_attempts
    ADD CONSTRAINT practical_attempts_pkey PRIMARY KEY (id);


--
-- TOC entry 5175 (class 2606 OID 16739)
-- Name: question_versions question_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.question_versions
    ADD CONSTRAINT question_versions_pkey PRIMARY KEY (id);


--
-- TOC entry 5177 (class 2606 OID 16741)
-- Name: question_versions question_versions_question_id_version_number_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.question_versions
    ADD CONSTRAINT question_versions_question_id_version_number_key UNIQUE (question_id, version_number);


--
-- TOC entry 5172 (class 2606 OID 16719)
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- TOC entry 5204 (class 2606 OID 16889)
-- Name: quiz_attempts quiz_attempts_id_quiz_version_id_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_id_quiz_version_id_key UNIQUE (id, quiz_version_id);


--
-- TOC entry 5206 (class 2606 OID 16887)
-- Name: quiz_attempts quiz_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_pkey PRIMARY KEY (id);


--
-- TOC entry 5165 (class 2606 OID 16679)
-- Name: quiz_categories quiz_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_categories
    ADD CONSTRAINT quiz_categories_pkey PRIMARY KEY (id);


--
-- TOC entry 5167 (class 2606 OID 16681)
-- Name: quiz_categories quiz_categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_categories
    ADD CONSTRAINT quiz_categories_slug_key UNIQUE (slug);


--
-- TOC entry 5192 (class 2606 OID 16809)
-- Name: quiz_version_questions quiz_version_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_version_questions
    ADD CONSTRAINT quiz_version_questions_pkey PRIMARY KEY (quiz_version_id, question_version_id);


--
-- TOC entry 5194 (class 2606 OID 16811)
-- Name: quiz_version_questions quiz_version_questions_quiz_version_id_position_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_version_questions
    ADD CONSTRAINT quiz_version_questions_quiz_version_id_position_key UNIQUE (quiz_version_id, "position");


--
-- TOC entry 5187 (class 2606 OID 16790)
-- Name: quiz_versions quiz_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_versions
    ADD CONSTRAINT quiz_versions_pkey PRIMARY KEY (id);


--
-- TOC entry 5189 (class 2606 OID 16792)
-- Name: quiz_versions quiz_versions_quiz_id_version_number_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_versions
    ADD CONSTRAINT quiz_versions_quiz_id_version_number_key UNIQUE (quiz_id, version_number);


--
-- TOC entry 5170 (class 2606 OID 16700)
-- Name: quizzes quizzes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_pkey PRIMARY KEY (id);


--
-- TOC entry 5147 (class 2606 OID 16597)
-- Name: sections sections_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_pkey PRIMARY KEY (id);


--
-- TOC entry 5149 (class 2606 OID 16599)
-- Name: sections sections_volume_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_volume_id_slug_key UNIQUE (volume_id, slug);


--
-- TOC entry 5200 (class 2606 OID 16857)
-- Name: user_article_progress user_article_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_article_progress
    ADD CONSTRAINT user_article_progress_pkey PRIMARY KEY (user_id, article_id);


--
-- TOC entry 5138 (class 2606 OID 16562)
-- Name: users users_auth_provider_auth_subject_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_auth_provider_auth_subject_key UNIQUE (auth_provider, auth_subject);


--
-- TOC entry 5140 (class 2606 OID 16560)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 5142 (class 2606 OID 16579)
-- Name: volumes volumes_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.volumes
    ADD CONSTRAINT volumes_pkey PRIMARY KEY (id);


--
-- TOC entry 5144 (class 2606 OID 16581)
-- Name: volumes volumes_slug_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.volumes
    ADD CONSTRAINT volumes_slug_key UNIQUE (slug);


--
-- TOC entry 5235 (class 1259 OID 17093)
-- Name: account_userId_idx; Type: INDEX; Schema: auth; Owner: postgres
--

CREATE INDEX "account_userId_idx" ON auth.account USING btree ("userId");


--
-- TOC entry 5232 (class 1259 OID 17092)
-- Name: session_userId_idx; Type: INDEX; Schema: auth; Owner: postgres
--

CREATE INDEX "session_userId_idx" ON auth.session USING btree ("userId");


--
-- TOC entry 5236 (class 1259 OID 17094)
-- Name: verification_identifier_idx; Type: INDEX; Schema: auth; Owner: postgres
--

CREATE INDEX verification_identifier_idx ON auth.verification USING btree (identifier);


--
-- TOC entry 5184 (class 1259 OID 16990)
-- Name: idx_answer_option_versions_question; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_answer_option_versions_question ON public.answer_option_versions USING btree (question_version_id);


--
-- TOC entry 5197 (class 1259 OID 16987)
-- Name: idx_article_quizzes_quiz; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_article_quizzes_quiz ON public.article_quizzes USING btree (quiz_id);


--
-- TOC entry 5244 (class 1259 OID 17216)
-- Name: idx_article_search_dictionary_trgm; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_article_search_dictionary_trgm ON public.article_search_dictionary USING gin (word public.gin_trgm_ops);


--
-- TOC entry 5241 (class 1259 OID 17116)
-- Name: idx_article_search_vector; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_article_search_vector ON public.article_search_index USING gin (search_vector);


--
-- TOC entry 5163 (class 1259 OID 16986)
-- Name: idx_articles_chapter_position; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_articles_chapter_position ON public.articles USING btree (chapter_id, "position");


--
-- TOC entry 5217 (class 1259 OID 16998)
-- Name: idx_attempt_answer_options_option; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_attempt_answer_options_option ON public.attempt_answer_options USING btree (answer_option_version_id);


--
-- TOC entry 5213 (class 1259 OID 16996)
-- Name: idx_attempt_answers_attempt; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_attempt_answers_attempt ON public.attempt_answers USING btree (attempt_id);


--
-- TOC entry 5214 (class 1259 OID 16997)
-- Name: idx_attempt_answers_question; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_attempt_answers_question ON public.attempt_answers USING btree (question_version_id);


--
-- TOC entry 5156 (class 1259 OID 16985)
-- Name: idx_chapters_parent_position; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_chapters_parent_position ON public.chapters USING btree (section_id, parent_id, "position");


--
-- TOC entry 5220 (class 1259 OID 16999)
-- Name: idx_favorite_articles_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_favorite_articles_date ON public.favorite_articles USING btree (user_id, created_at DESC);


--
-- TOC entry 5223 (class 1259 OID 17000)
-- Name: idx_favorite_quizzes_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_favorite_quizzes_date ON public.favorite_quizzes USING btree (user_id, created_at DESC);


--
-- TOC entry 5249 (class 1259 OID 17288)
-- Name: idx_practical_ai_events_user_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_practical_ai_events_user_date ON public.practical_ai_events USING btree (user_id, created_at DESC);


--
-- TOC entry 5245 (class 1259 OID 17263)
-- Name: idx_practical_attempts_user_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_practical_attempts_user_date ON public.practical_attempts USING btree (user_id, submitted_at DESC);


--
-- TOC entry 5246 (class 1259 OID 17264)
-- Name: idx_practical_attempts_user_task; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_practical_attempts_user_task ON public.practical_attempts USING btree (user_id, task_id, submitted_at DESC);


--
-- TOC entry 5198 (class 1259 OID 16993)
-- Name: idx_progress_user_status; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_progress_user_status ON public.user_article_progress USING btree (user_id, status);


--
-- TOC entry 5173 (class 1259 OID 16989)
-- Name: idx_question_versions_question; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_question_versions_question ON public.question_versions USING btree (question_id);


--
-- TOC entry 5201 (class 1259 OID 16994)
-- Name: idx_quiz_attempts_user_date; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quiz_attempts_user_date ON public.quiz_attempts USING btree (user_id, started_at DESC);


--
-- TOC entry 5202 (class 1259 OID 16995)
-- Name: idx_quiz_attempts_version; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quiz_attempts_version ON public.quiz_attempts USING btree (quiz_version_id);


--
-- TOC entry 5185 (class 1259 OID 16991)
-- Name: idx_quiz_versions_quiz; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quiz_versions_quiz ON public.quiz_versions USING btree (quiz_id, version_number DESC);


--
-- TOC entry 5168 (class 1259 OID 16988)
-- Name: idx_quizzes_category; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_quizzes_category ON public.quizzes USING btree (category_id);


--
-- TOC entry 5190 (class 1259 OID 16992)
-- Name: idx_qvq_question; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_qvq_question ON public.quiz_version_questions USING btree (question_version_id);


--
-- TOC entry 5145 (class 1259 OID 16984)
-- Name: idx_sections_volume_position; Type: INDEX; Schema: public; Owner: postgres
--

CREATE INDEX idx_sections_volume_position ON public.sections USING btree (volume_id, "position");


--
-- TOC entry 5282 (class 2620 OID 17003)
-- Name: answer_option_versions immutable_answer_option_versions; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER immutable_answer_option_versions BEFORE DELETE OR UPDATE ON public.answer_option_versions FOR EACH ROW EXECUTE FUNCTION public.prevent_published_snapshot_changes();


--
-- TOC entry 5281 (class 2620 OID 17002)
-- Name: question_versions immutable_question_versions; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER immutable_question_versions BEFORE DELETE OR UPDATE ON public.question_versions FOR EACH ROW EXECUTE FUNCTION public.prevent_published_snapshot_changes();


--
-- TOC entry 5284 (class 2620 OID 17005)
-- Name: quiz_version_questions immutable_quiz_version_questions; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER immutable_quiz_version_questions BEFORE DELETE OR UPDATE ON public.quiz_version_questions FOR EACH ROW EXECUTE FUNCTION public.prevent_published_snapshot_changes();


--
-- TOC entry 5283 (class 2620 OID 17004)
-- Name: quiz_versions immutable_quiz_versions; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER immutable_quiz_versions BEFORE DELETE OR UPDATE ON public.quiz_versions FOR EACH ROW EXECUTE FUNCTION public.prevent_published_snapshot_changes();


--
-- TOC entry 5277 (class 2606 OID 17072)
-- Name: account account_userId_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: postgres
--

ALTER TABLE ONLY auth.account
    ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES auth."user"(id) ON DELETE CASCADE;


--
-- TOC entry 5276 (class 2606 OID 17053)
-- Name: session session_userId_fkey; Type: FK CONSTRAINT; Schema: auth; Owner: postgres
--

ALTER TABLE ONLY auth.session
    ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES auth."user"(id) ON DELETE CASCADE;


--
-- TOC entry 5258 (class 2606 OID 16766)
-- Name: answer_option_versions answer_option_versions_question_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.answer_option_versions
    ADD CONSTRAINT answer_option_versions_question_version_id_fkey FOREIGN KEY (question_version_id) REFERENCES public.question_versions(id) ON DELETE RESTRICT;


--
-- TOC entry 5262 (class 2606 OID 16832)
-- Name: article_quizzes article_quizzes_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.article_quizzes
    ADD CONSTRAINT article_quizzes_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- TOC entry 5263 (class 2606 OID 16837)
-- Name: article_quizzes article_quizzes_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.article_quizzes
    ADD CONSTRAINT article_quizzes_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON DELETE CASCADE;


--
-- TOC entry 5278 (class 2606 OID 17111)
-- Name: article_search_index article_search_index_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.article_search_index
    ADD CONSTRAINT article_search_index_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- TOC entry 5255 (class 2606 OID 16664)
-- Name: articles articles_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.articles
    ADD CONSTRAINT articles_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.chapters(id) ON DELETE RESTRICT;


--
-- TOC entry 5270 (class 2606 OID 16936)
-- Name: attempt_answer_options attempt_answer_options_attempt_answer_id_question_version__fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attempt_answer_options
    ADD CONSTRAINT attempt_answer_options_attempt_answer_id_question_version__fkey FOREIGN KEY (attempt_answer_id, question_version_id) REFERENCES public.attempt_answers(id, question_version_id) ON DELETE CASCADE;


--
-- TOC entry 5271 (class 2606 OID 16941)
-- Name: attempt_answer_options attempt_answer_options_question_version_id_answer_option_v_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attempt_answer_options
    ADD CONSTRAINT attempt_answer_options_question_version_id_answer_option_v_fkey FOREIGN KEY (question_version_id, answer_option_version_id) REFERENCES public.answer_option_versions(question_version_id, id) ON DELETE RESTRICT;


--
-- TOC entry 5268 (class 2606 OID 16918)
-- Name: attempt_answers attempt_answers_attempt_id_quiz_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_attempt_id_quiz_version_id_fkey FOREIGN KEY (attempt_id, quiz_version_id) REFERENCES public.quiz_attempts(id, quiz_version_id) ON DELETE CASCADE;


--
-- TOC entry 5269 (class 2606 OID 16923)
-- Name: attempt_answers attempt_answers_quiz_version_id_question_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.attempt_answers
    ADD CONSTRAINT attempt_answers_quiz_version_id_question_version_id_fkey FOREIGN KEY (quiz_version_id, question_version_id) REFERENCES public.quiz_version_questions(quiz_version_id, question_version_id) ON DELETE RESTRICT;


--
-- TOC entry 5253 (class 2606 OID 16629)
-- Name: chapters chapters_parent_id_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chapters
    ADD CONSTRAINT chapters_parent_id_section_id_fkey FOREIGN KEY (parent_id, section_id) REFERENCES public.chapters(id, section_id) ON DELETE RESTRICT;


--
-- TOC entry 5254 (class 2606 OID 16624)
-- Name: chapters chapters_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.chapters
    ADD CONSTRAINT chapters_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.sections(id) ON DELETE RESTRICT;


--
-- TOC entry 5272 (class 2606 OID 16960)
-- Name: favorite_articles favorite_articles_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorite_articles
    ADD CONSTRAINT favorite_articles_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE CASCADE;


--
-- TOC entry 5273 (class 2606 OID 16955)
-- Name: favorite_articles favorite_articles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorite_articles
    ADD CONSTRAINT favorite_articles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 5274 (class 2606 OID 16979)
-- Name: favorite_quizzes favorite_quizzes_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorite_quizzes
    ADD CONSTRAINT favorite_quizzes_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON DELETE CASCADE;


--
-- TOC entry 5275 (class 2606 OID 16974)
-- Name: favorite_quizzes favorite_quizzes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.favorite_quizzes
    ADD CONSTRAINT favorite_quizzes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 5280 (class 2606 OID 17283)
-- Name: practical_ai_events practical_ai_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.practical_ai_events
    ADD CONSTRAINT practical_ai_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 5279 (class 2606 OID 17258)
-- Name: practical_attempts practical_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.practical_attempts
    ADD CONSTRAINT practical_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 5257 (class 2606 OID 16742)
-- Name: question_versions question_versions_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.question_versions
    ADD CONSTRAINT question_versions_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE RESTRICT;


--
-- TOC entry 5266 (class 2606 OID 16895)
-- Name: quiz_attempts quiz_attempts_quiz_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_quiz_version_id_fkey FOREIGN KEY (quiz_version_id) REFERENCES public.quiz_versions(id) ON DELETE RESTRICT;


--
-- TOC entry 5267 (class 2606 OID 16890)
-- Name: quiz_attempts quiz_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- TOC entry 5260 (class 2606 OID 16817)
-- Name: quiz_version_questions quiz_version_questions_question_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_version_questions
    ADD CONSTRAINT quiz_version_questions_question_version_id_fkey FOREIGN KEY (question_version_id) REFERENCES public.question_versions(id) ON DELETE RESTRICT;


--
-- TOC entry 5261 (class 2606 OID 16812)
-- Name: quiz_version_questions quiz_version_questions_quiz_version_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_version_questions
    ADD CONSTRAINT quiz_version_questions_quiz_version_id_fkey FOREIGN KEY (quiz_version_id) REFERENCES public.quiz_versions(id) ON DELETE RESTRICT;


--
-- TOC entry 5259 (class 2606 OID 16793)
-- Name: quiz_versions quiz_versions_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quiz_versions
    ADD CONSTRAINT quiz_versions_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON DELETE RESTRICT;


--
-- TOC entry 5256 (class 2606 OID 16701)
-- Name: quizzes quizzes_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.quiz_categories(id) ON DELETE SET NULL;


--
-- TOC entry 5252 (class 2606 OID 16600)
-- Name: sections sections_volume_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.sections
    ADD CONSTRAINT sections_volume_id_fkey FOREIGN KEY (volume_id) REFERENCES public.volumes(id) ON DELETE RESTRICT;


--
-- TOC entry 5264 (class 2606 OID 16863)
-- Name: user_article_progress user_article_progress_article_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_article_progress
    ADD CONSTRAINT user_article_progress_article_id_fkey FOREIGN KEY (article_id) REFERENCES public.articles(id) ON DELETE RESTRICT;


--
-- TOC entry 5265 (class 2606 OID 16858)
-- Name: user_article_progress user_article_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.user_article_progress
    ADD CONSTRAINT user_article_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


-- Completed on 2026-11-29 20:48:28

--
-- PostgreSQL database dump complete
--

\unrestrict Ohak2c8O4yb0VmTaY9gyMfdern2JrWqYhXQQWI9zDvYOzwfuehKH18eALj98xRh

