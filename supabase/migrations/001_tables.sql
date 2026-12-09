-- GK & Trivia Hub, migration 001: types, tables, indexes, triggers.
-- Run once in Supabase: SQL Editor > New query > paste > Run.

-- ---------- types ----------
create type public.user_role as enum ('learner', 'admin');
create type public.question_type as enum ('mcq', 'one_word');
create type public.difficulty as enum ('easy', 'medium', 'hard');
create type public.question_status as enum ('draft', 'saved');
create type public.quiz_status as enum ('draft', 'released', 'archived');
create type public.attempt_status as enum ('in_progress', 'submitted');
create type public.challenge_status as enum ('open', 'accepted', 'rejected');

-- ---------- shared helpers ----------
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- One definition of "same answer": ignore case, extra spaces, and
-- punctuation at the start or end. The grader and the hint on screen both follow this.
create function public.normalize_answer(t text) returns text
language sql immutable as $$
  select regexp_replace(
           regexp_replace(lower(btrim(coalesce(t, ''))), '\s+', ' ', 'g'),
           '^[^[:alnum:]]+|[^[:alnum:]]+$', '', 'g')
$$;

-- ---------- people and settings ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default 'Learner' check (char_length(display_name) <= 60),
  role public.user_role not null default 'learner',
  created_at timestamptz not null default now()
);

create table public.app_settings (
  key text primary key,
  value jsonb not null
);
insert into public.app_settings (key, value) values
  ('time_sensitive_default_note',
   to_jsonb('This answer may change over time. Check a current source for the latest.'::text)),
  ('limits', '{"question_chars":2000,"option_chars":200,"explanation_chars":5000,"proof_files":3,"proof_mb":2}'::jsonb);

-- create a profile automatically when someone signs up
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), 'Learner'), 60))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- organising ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 40),
  position int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- questions ----------
create table public.questions (
  id uuid primary key default gen_random_uuid(),
  type public.question_type not null,
  body jsonb not null,
  body_text text not null default '' check (char_length(body_text) <= 2000),
  image_path text,
  options jsonb,
  difficulty public.difficulty not null default 'medium',
  category_id uuid references public.categories (id) on delete set null,
  status public.question_status not null default 'draft',
  in_bank boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('simple', coalesce(body_text, ''))) stored,
  constraint options_match_type check (
    (type = 'mcq' and jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4
       and octet_length(options::text) <= 4000)
    or (type = 'one_word' and options is null))
);
create index questions_search_idx on public.questions using gin (search);
create index questions_filter_idx on public.questions (in_bank, status, difficulty, category_id);
create trigger questions_updated before update on public.questions
  for each row execute function public.set_updated_at();

-- answer key: only admins can ever read this table directly
create table public.question_answers (
  question_id uuid primary key references public.questions (id) on delete cascade,
  correct_option smallint check (correct_option between 0 and 3),
  accepted_answers text[],
  explanation jsonb,
  is_time_sensitive boolean not null default false,
  time_sensitive_note text check (char_length(time_sensitive_note) <= 1000),
  answer_updated_at timestamptz
);

create table public.question_tags (
  question_id uuid not null references public.questions (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (question_id, tag_id)
);
create index question_tags_tag_idx on public.question_tags (tag_id);

-- ---------- quizzes ----------
create table public.quizzes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 500),
  category_id uuid references public.categories (id) on delete set null,
  collection_id uuid references public.collections (id) on delete set null,
  duration_minutes int not null default 30 check (duration_minutes between 1 and 600),
  status public.quiz_status not null default 'draft',
  created_at timestamptz not null default now(),
  released_at timestamptz,
  signed_in_attempts int not null default 0,
  guest_attempts int not null default 0
);
create index quizzes_status_idx on public.quizzes (status, collection_id);

create table public.quiz_questions (
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete restrict,
  position int not null,
  marks_correct numeric(6, 2) not null default 1 check (marks_correct >= 0),
  marks_wrong numeric(6, 2) not null default 0 check (marks_wrong >= 0),  -- stored as a positive penalty
  primary key (quiz_id, question_id),
  unique (quiz_id, position) deferrable initially deferred
);
create index quiz_questions_question_idx on public.quiz_questions (question_id);

-- ---------- attempts (signed-in users only) ----------
create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  status public.attempt_status not null default 'in_progress',
  started_at timestamptz not null default now(),
  deadline_at timestamptz not null,
  submitted_at timestamptz,
  score numeric(8, 2),
  max_score numeric(8, 2),
  correct_count int,
  wrong_count int,
  unattempted_count int
);
-- one finished result and one running attempt per user and quiz
create unique index attempts_one_submitted on public.attempts (user_id, quiz_id) where status = 'submitted';
create unique index attempts_one_running on public.attempts (user_id, quiz_id) where status = 'in_progress';
create index attempts_quiz_idx on public.attempts (quiz_id, status);

-- only locked answers are stored; no row means not attempted
create table public.attempt_answers (
  attempt_id uuid not null references public.attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  answer text not null check (char_length(answer) between 1 and 200),
  locked_at timestamptz not null default now(),
  is_correct boolean,
  primary key (attempt_id, question_id)
);
create index attempt_answers_question_idx on public.attempt_answers (question_id);

-- ---------- challenges ----------
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  quiz_id uuid not null references public.quizzes (id) on delete cascade,
  proposed_answer text not null check (char_length(proposed_answer) between 1 and 200),
  description jsonb not null check (octet_length(description::text) <= 20000),
  proof_link text check (proof_link ~* '^https?://' and char_length(proof_link) <= 500),
  status public.challenge_status not null default 'open',
  admin_comment text check (char_length(admin_comment) <= 140),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  purge_at timestamptz
);
create unique index challenges_one_open on public.challenges (user_id, question_id) where status = 'open';
create index challenges_status_idx on public.challenges (status, created_at);
create index challenges_question_idx on public.challenges (question_id);
create index challenges_quiz_idx on public.challenges (quiz_id);

create table public.challenge_files (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  path text not null,
  mime text not null,
  size_bytes int not null check (size_bytes between 1 and 2097152)
);
create index challenge_files_challenge_idx on public.challenge_files (challenge_id);

-- what the learner keeps after the admin copy is purged
create table public.challenge_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quiz_title text not null,
  question_snippet text not null,
  decision public.challenge_status not null check (decision in ('accepted', 'rejected')),
  admin_comment text check (char_length(admin_comment) <= 140),
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  purge_at timestamptz
);
create index challenge_notices_user_idx on public.challenge_notices (user_id);

-- ---------- votes and feedback ----------
create table public.question_votes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  vote smallint not null check (vote in (-1, 1)),
  primary key (user_id, question_id)
);
create index question_votes_question_idx on public.question_votes (question_id);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  quiz_id uuid references public.quizzes (id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  comment jsonb check (octet_length(comment::text) <= 20000),
  created_at timestamptz not null default now()
);
create index feedback_quiz_idx on public.feedback (quiz_id);

-- ---------- rules enforced by the database itself ----------
-- change of the answer key stamps answer_updated_at (drives the "Answer corrected" tag)
create function public.stamp_answer_update() returns trigger
language plpgsql as $$
begin
  if new.correct_option is distinct from old.correct_option
     or new.accepted_answers is distinct from old.accepted_answers then
    new.answer_updated_at = now();
  end if;
  return new;
end $$;
create trigger question_answers_stamp before update on public.question_answers
  for each row execute function public.stamp_answer_update();

-- after release: marks, order, membership and question type are locked
create function public.guard_quiz_questions() returns trigger
language plpgsql security definer set search_path = public as $$
declare v public.quiz_status; qid uuid; locked boolean;
begin
  select status into v from public.quizzes where id = coalesce(new.quiz_id, old.quiz_id);
  if v is null or v = 'draft' then return coalesce(new, old); end if;   -- no quiz (being deleted) or still a draft
  if tg_op = 'UPDATE' and new.marks_correct = old.marks_correct and new.marks_wrong = old.marks_wrong
     and new.position = old.position then
    return new;
  end if;
  raise exception 'This quiz is released. Marks, order and questions are locked.' using errcode = 'P0001';
end $$;
create trigger quiz_questions_guard before insert or update or delete on public.quiz_questions
  for each row execute function public.guard_quiz_questions();

create function public.guard_question_type() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.type is distinct from old.type and exists (
       select 1 from public.quiz_questions qq join public.quizzes z on z.id = qq.quiz_id
       where qq.question_id = old.id and z.status <> 'draft') then
    raise exception 'The type of a question used in a released quiz cannot change.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger questions_type_guard before update on public.questions
  for each row execute function public.guard_question_type();

-- releasing: needs questions, none still a draft; stamps released_at once
create function public.guard_quiz_release() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'released' and old.status = 'draft' then
    if not exists (select 1 from public.quiz_questions where quiz_id = new.id) then
      raise exception 'Add at least one question before releasing.' using errcode = 'P0001';
    end if;
    if exists (select 1 from public.quiz_questions qq join public.questions q on q.id = qq.question_id
               where qq.quiz_id = new.id and q.status = 'draft') then
      raise exception 'Some questions are still drafts. Save them first.' using errcode = 'P0001';
    end if;
  end if;
  if new.status = 'released' and new.released_at is null then new.released_at = now(); end if;
  if new.status = 'draft' and old.status <> 'draft' then
    raise exception 'A released quiz cannot go back to draft. Archive it instead.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger quizzes_release_guard before update on public.quizzes
  for each row execute function public.guard_quiz_release();

-- a quiz with a pending challenge cannot be deleted
create function public.guard_quiz_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.challenges where quiz_id = old.id and status = 'open') then
    raise exception 'This quiz has a challenge waiting for a decision. Resolve it first.' using errcode = 'P0001';
  end if;
  return old;
end $$;
create trigger quizzes_delete_guard before delete on public.quizzes
  for each row execute function public.guard_quiz_delete();
