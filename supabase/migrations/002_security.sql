-- GK & Trivia Hub, migration 002: who can see and change what.
-- Run once, after 001. Nothing is open to the website until it is granted here.

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- start from a closed door
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon, authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.normalize_answer(text) to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.collections enable row level security;
alter table public.questions enable row level security;
alter table public.question_answers enable row level security;
alter table public.question_tags enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.attempts enable row level security;
alter table public.attempt_answers enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_files enable row level security;
alter table public.challenge_notices enable row level security;
alter table public.question_votes enable row level security;
alter table public.feedback enable row level security;

-- ---------- admin-only tables: admins can do everything, nobody else anything ----------
grant select, insert, update, delete on
  public.tags, public.questions, public.question_answers, public.question_tags, public.quiz_questions
  to authenticated;
create policy admin_all on public.tags for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.questions for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.question_answers for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.question_tags for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_all on public.quiz_questions for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- readable by everyone, changed by admins ----------
grant select on public.categories, public.collections, public.app_settings to anon, authenticated;
grant insert, update, delete on public.categories, public.collections, public.app_settings to authenticated;
create policy read_all on public.categories for select to anon, authenticated using (true);
create policy read_all on public.collections for select to anon, authenticated using (true);
create policy read_all on public.app_settings for select to anon, authenticated using (true);
create policy admin_write on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_write on public.collections for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_write on public.app_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- quizzes: everyone sees released ones, admins see and change all ----------
grant select on public.quizzes to anon, authenticated;
grant insert, update, delete on public.quizzes to authenticated;
create policy read_released on public.quizzes for select to anon, authenticated using (status = 'released');
create policy admin_all on public.quizzes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------- profiles: see your own, change only your display name ----------
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
create policy read_own on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------- learner data: read your own, written only through server functions ----------
grant select on public.attempts, public.challenges, public.challenge_files, public.challenge_notices to authenticated;
create policy read_own on public.attempts for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy read_own on public.challenges for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy read_own on public.challenge_files for select to authenticated using (
  public.is_admin() or exists (select 1 from public.challenges c where c.id = challenge_id and c.user_id = auth.uid()));
create policy read_own on public.challenge_notices for select to authenticated using (user_id = auth.uid());

-- locked answers, votes and feedback: admins may read; learners use functions only
grant select on public.attempt_answers, public.question_votes, public.feedback to authenticated;
create policy admin_read on public.attempt_answers for select to authenticated using (public.is_admin());
create policy admin_read on public.question_votes for select to authenticated using (public.is_admin());
create policy admin_read on public.feedback for select to authenticated using (public.is_admin());
