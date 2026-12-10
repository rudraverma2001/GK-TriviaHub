-- Stage 7: resume from the home card, and safe handling of attempts whose time has run out.
-- Run once in the Supabase SQL Editor.

-- Finishes (scores and saves) the signed-in user's attempts whose time and 2 minute grace are over.
create or replace function public._close_my_expired(p_quiz_id uuid default null) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id from public.attempts
           where user_id = auth.uid() and status = 'in_progress'
             and deadline_at + interval '2 minutes' < now()
             and (p_quiz_id is null or quiz_id = p_quiz_id)
  loop
    perform public._close_attempt(r.id);
  end loop;
end $$;

-- Start page: closes this quiz's expired attempt first, so nobody is sent into a new attempt by surprise.
create or replace function public.get_my_quiz_state(p_quiz_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.attempts; r public.attempts;
begin
  perform public._close_my_expired(p_quiz_id);
  select * into s from public.attempts where user_id = auth.uid() and quiz_id = p_quiz_id and status = 'submitted';
  select * into r from public.attempts where user_id = auth.uid() and quiz_id = p_quiz_id and status = 'in_progress';
  return jsonb_build_object(
    'server_now', now(),
    'submitted', case when s.id is null then null else jsonb_build_object(
        'attempt_id', s.id, 'score', s.score, 'max_score', s.max_score, 'submitted_at', s.submitted_at) end,
    'in_progress', case when r.id is null then null
        else jsonb_build_object('attempt_id', r.id, 'deadline_at', r.deadline_at) end);
end $$;

-- Home page: closes expired attempts, then returns running attempts and saved results in one call.
create or replace function public.get_my_home_state() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return jsonb_build_object('server_now', now(), 'running', '[]'::jsonb, 'results', '[]'::jsonb); end if;
  perform public._close_my_expired(null);
  return jsonb_build_object(
    'server_now', now(),
    'running', coalesce((select jsonb_agg(jsonb_build_object('attempt_id', a.id, 'quiz_id', a.quiz_id, 'deadline_at', a.deadline_at))
                          from public.attempts a where a.user_id = auth.uid() and a.status = 'in_progress'), '[]'::jsonb),
    'results', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'quiz_id', a.quiz_id, 'score', a.score, 'max_score', a.max_score))
                          from public.attempts a where a.user_id = auth.uid() and a.status = 'submitted'), '[]'::jsonb));
end $$;

-- start_attempt now accepts the attempt the learner expects to resume (p_expect).
-- If that attempt has already been closed, nothing new starts: the caller is told it expired.
drop function if exists public.start_attempt(uuid);
create function public.start_attempt(p_quiz_id uuid, p_expect uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare z public.quizzes; r public.attempts;
begin
  if auth.uid() is null then raise exception 'Sign in to save attempts' using errcode = '28000'; end if;
  select * into z from public.quizzes where id = p_quiz_id and status = 'released';
  if not found then raise exception 'Quiz not found' using errcode = 'P0002'; end if;

  select * into r from public.attempts where user_id = auth.uid() and quiz_id = p_quiz_id and status = 'in_progress' for update;
  if found and r.deadline_at + interval '2 minutes' < now() then
    perform public._close_attempt(r.id);   -- the old one ran out: finish it
    r := null;
  end if;
  if p_expect is not null and (r.id is null or r.id <> p_expect) then
    return jsonb_build_object('expired', true, 'attempt_id', p_expect);
  end if;
  if r.id is null then
    insert into public.attempts (user_id, quiz_id, deadline_at)
      values (auth.uid(), p_quiz_id, now() + make_interval(mins => z.duration_minutes))
      returning * into r;
    update public.quizzes set signed_in_attempts = signed_in_attempts + 1 where id = p_quiz_id;
  end if;
  return jsonb_build_object('expired', false, 'attempt_id', r.id, 'started_at', r.started_at, 'deadline_at', r.deadline_at,
    'server_now', now(),
    'locked', coalesce((select jsonb_object_agg(question_id::text, answer)
                        from public.attempt_answers where attempt_id = r.id), '{}'::jsonb));
end $$;

revoke all on function public._close_my_expired(uuid), public.get_my_home_state(), public.start_attempt(uuid, uuid) from public, anon, authenticated;
grant execute on function public.get_my_home_state(), public.start_attempt(uuid, uuid) to authenticated;
-- get_my_quiz_state keeps its existing grant (create or replace does not change it)
