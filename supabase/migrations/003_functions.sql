-- GK & Trivia Hub, migration 003: the server functions the website calls.
-- Run once, after 002. Answers are checked and scored here, never in the browser.

-- =====================================================================
-- internal helpers (not callable from the website)
-- =====================================================================

-- Scores a set of answers {question_id: answer} against a quiz. One place for the grading rules.
create function public._score_quiz(p_quiz_id uuid, p_answers jsonb)
returns table (
  question_id uuid, pos int, type public.question_type, body jsonb, image_path text, options jsonb,
  marks_correct numeric, marks_wrong numeric, your_answer text, is_answered boolean, is_correct boolean,
  earned numeric, correct_option smallint, correct_text text, explanation jsonb,
  is_time_sensitive boolean, time_sensitive_note text, answer_updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select q.id, qq.position, q.type, q.body, q.image_path, q.options,
         qq.marks_correct, qq.marks_wrong,
         a.ans, a.ans is not null, c.ok,
         case when a.ans is null then 0 when c.ok then qq.marks_correct else -qq.marks_wrong end,
         k.correct_option,
         case when q.type = 'one_word' then k.accepted_answers[1] end,
         k.explanation, k.is_time_sensitive, k.time_sensitive_note, k.answer_updated_at
  from public.quiz_questions qq
  join public.questions q on q.id = qq.question_id
  join public.question_answers k on k.question_id = q.id
  cross join lateral (select p_answers ->> q.id::text as ans) a
  cross join lateral (
    select a.ans is not null and case q.type
      when 'mcq' then a.ans ~ '^[0-3]$' and a.ans::smallint = k.correct_option
      else exists (select 1 from unnest(k.accepted_answers) x
                   where public.normalize_answer(x) = public.normalize_answer(a.ans)
                     and public.normalize_answer(x) <> '')
    end as ok) c
  where qq.quiz_id = p_quiz_id
  order by qq.position
$$;

-- Final scoring of a stored attempt. Used when submitting and when an answer key changes.
create function public._finalize_attempt(p_attempt_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_quiz uuid; v_answers jsonb;
begin
  select quiz_id into v_quiz from public.attempts where id = p_attempt_id;
  select coalesce(jsonb_object_agg(question_id::text, answer), '{}'::jsonb) into v_answers
    from public.attempt_answers where attempt_id = p_attempt_id;

  update public.attempt_answers aa set is_correct = s.is_correct
    from public._score_quiz(v_quiz, v_answers) s
    where aa.attempt_id = p_attempt_id and aa.question_id = s.question_id;

  update public.attempts a set
      score = t.score, max_score = t.max_score,
      correct_count = t.correct, wrong_count = t.wrong, unattempted_count = t.unattempted
    from (select coalesce(sum(earned), 0) as score,
                 coalesce(sum(marks_correct), 0) as max_score,
                 count(*) filter (where is_correct) as correct,
                 count(*) filter (where is_answered and not is_correct) as wrong,
                 count(*) filter (where not is_answered) as unattempted
            from public._score_quiz(v_quiz, v_answers)) t
    where a.id = p_attempt_id;
end $$;

-- Closes an attempt and replaces the user's older result.
create function public._close_attempt(p_attempt_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.attempts;
begin
  select * into v from public.attempts where id = p_attempt_id for update;
  if v.status = 'submitted' then return; end if;
  delete from public.attempts where user_id = v.user_id and quiz_id = v.quiz_id and status = 'submitted';
  update public.attempts set status = 'submitted', submitted_at = least(now(), deadline_at + interval '2 minutes')
    where id = p_attempt_id;
  perform public._finalize_attempt(p_attempt_id);
end $$;

-- Marks a challenge as decided and leaves a short notice for the learner.
create function public._finish_challenge(p_id uuid, p_decision public.challenge_status, p_comment text)
returns void
language plpgsql security definer set search_path = public as $$
declare c public.challenges; v_title text; v_snip text;
begin
  select * into c from public.challenges where id = p_id and status = 'open' for update;
  if not found then return; end if;
  update public.challenges set status = p_decision, admin_comment = nullif(btrim(p_comment), ''),
         resolved_at = now(), purge_at = now() + interval '24 hours' where id = p_id;
  select title into v_title from public.quizzes where id = c.quiz_id;
  select left(body_text, 90) into v_snip from public.questions where id = c.question_id;
  insert into public.challenge_notices (user_id, quiz_title, question_snippet, decision, admin_comment)
    values (c.user_id, coalesce(v_title, ''), coalesce(v_snip, ''), p_decision, nullif(btrim(p_comment), ''));
end $$;

-- =====================================================================
-- keep-alive
-- =====================================================================
create function public.ping() returns timestamptz
language sql stable as $$ select now() $$;

-- =====================================================================
-- taking a quiz
-- =====================================================================

-- The paper: questions without any answers. Works for guests too.
create function public.get_quiz_paper(p_quiz_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare z public.quizzes;
begin
  select * into z from public.quizzes where id = p_quiz_id and status = 'released';
  if not found then raise exception 'Quiz not found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'quiz', jsonb_build_object('id', z.id, 'title', z.title, 'description', z.description,
                               'duration_minutes', z.duration_minutes),
    'server_now', now(),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'position', qq.position, 'type', q.type, 'body', q.body,
        'image_path', q.image_path, 'options', q.options,
        'marks_correct', qq.marks_correct, 'marks_wrong', qq.marks_wrong) order by qq.position)
      from public.quiz_questions qq join public.questions q on q.id = qq.question_id
      where qq.quiz_id = z.id), '[]'::jsonb));
end $$;

-- What the start screen needs: earlier result, running attempt, server clock.
create function public.get_my_quiz_state(p_quiz_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s public.attempts; r public.attempts;
begin
  select * into s from public.attempts where user_id = auth.uid() and quiz_id = p_quiz_id and status = 'submitted';
  select * into r from public.attempts where user_id = auth.uid() and quiz_id = p_quiz_id and status = 'in_progress';
  return jsonb_build_object(
    'server_now', now(),
    'submitted', case when s.id is null then null else jsonb_build_object(
        'attempt_id', s.id, 'score', s.score, 'max_score', s.max_score, 'submitted_at', s.submitted_at) end,
    'in_progress', case when r.id is null or r.deadline_at + interval '2 minutes' < now() then null
        else jsonb_build_object('attempt_id', r.id, 'deadline_at', r.deadline_at) end);
end $$;

-- Starts a new attempt, or resumes the running one. The timer is fixed here, on the server.
create function public.start_attempt(p_quiz_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare z public.quizzes; r public.attempts; v_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to save attempts' using errcode = '28000'; end if;
  select * into z from public.quizzes where id = p_quiz_id and status = 'released';
  if not found then raise exception 'Quiz not found' using errcode = 'P0002'; end if;

  select * into r from public.attempts where user_id = auth.uid() and quiz_id = p_quiz_id and status = 'in_progress' for update;
  if found and r.deadline_at + interval '2 minutes' < now() then
    perform public._close_attempt(r.id);   -- the old one ran out: finish it, then start fresh
    r := null;
  end if;
  if r.id is null then
    insert into public.attempts (user_id, quiz_id, deadline_at)
      values (auth.uid(), p_quiz_id, now() + make_interval(mins => z.duration_minutes))
      returning * into r;
    update public.quizzes set signed_in_attempts = signed_in_attempts + 1 where id = p_quiz_id;
  end if;
  return jsonb_build_object('attempt_id', r.id, 'started_at', r.started_at, 'deadline_at', r.deadline_at,
    'server_now', now(),
    'locked', coalesce((select jsonb_object_agg(question_id::text, answer)
                        from public.attempt_answers where attempt_id = r.id), '{}'::jsonb));
end $$;

-- Locks one answer. Nothing can be locked after time is up; a lock stamped before the
-- deadline may arrive up to 2 minutes late (network delay only).
create function public.lock_answer(p_attempt_id uuid, p_question_id uuid, p_answer text,
                                   p_locked_at timestamptz default now())
returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.attempts; t public.question_type; v_ans text := btrim(p_answer); v_stamp timestamptz;
        v_old text;
begin
  select * into a from public.attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  if a.status <> 'in_progress' then raise exception 'This attempt is already submitted' using errcode = 'P0001'; end if;

  v_stamp := least(coalesce(p_locked_at, now()), now());
  if not (now() <= a.deadline_at or (v_stamp <= a.deadline_at and now() <= a.deadline_at + interval '2 minutes')) then
    raise exception 'Time is up' using errcode = 'P0001';
  end if;

  select q.type into t from public.quiz_questions qq join public.questions q on q.id = qq.question_id
    where qq.quiz_id = a.quiz_id and qq.question_id = p_question_id;
  if t is null then raise exception 'Question is not part of this quiz' using errcode = 'P0001'; end if;
  if t = 'mcq' and v_ans !~ '^[0-3]$' then raise exception 'Pick one of the four options' using errcode = '22023'; end if;
  if public.normalize_answer(v_ans) = '' then raise exception 'Type an answer first' using errcode = '22023'; end if;

  select answer into v_old from public.attempt_answers where attempt_id = a.id and question_id = p_question_id;
  if found then
    if v_old = v_ans then return jsonb_build_object('ok', true, 'already', true); end if;  -- a retried lock
    raise exception 'This answer is already locked' using errcode = 'P0001';
  end if;
  insert into public.attempt_answers (attempt_id, question_id, answer, locked_at)
    values (a.id, p_question_id, v_ans, v_stamp);
  return jsonb_build_object('ok', true);
end $$;

-- Submits and scores. Safe to call twice.
create function public.submit_attempt(p_attempt_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.attempts;
begin
  select * into a from public.attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  perform public._close_attempt(p_attempt_id);
  select * into a from public.attempts where id = p_attempt_id;
  return jsonb_build_object('attempt_id', a.id, 'score', a.score, 'max_score', a.max_score,
    'correct', a.correct_count, 'wrong', a.wrong_count, 'unattempted', a.unattempted_count);
end $$;

-- The full review, only after submitting.
create function public.get_attempt_review(p_attempt_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a public.attempts; z public.quizzes; v_answers jsonb;
begin
  select * into a from public.attempts where id = p_attempt_id and user_id = auth.uid() and status = 'submitted';
  if not found then raise exception 'Result not available' using errcode = 'P0002'; end if;
  select * into z from public.quizzes where id = a.quiz_id;
  select coalesce(jsonb_object_agg(question_id::text, answer), '{}'::jsonb) into v_answers
    from public.attempt_answers where attempt_id = a.id;
  return jsonb_build_object(
    'quiz', jsonb_build_object('id', z.id, 'title', z.title),
    'score', a.score, 'max_score', a.max_score, 'correct', a.correct_count, 'wrong', a.wrong_count,
    'unattempted', a.unattempted_count, 'submitted_at', a.submitted_at,
    'questions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.question_id, 'position', s.pos, 'type', s.type, 'body', s.body, 'image_path', s.image_path,
        'options', s.options, 'marks_correct', s.marks_correct, 'marks_wrong', s.marks_wrong,
        'your_answer', s.your_answer, 'is_answered', s.is_answered, 'is_correct', s.is_correct,
        'earned', s.earned, 'correct_option', s.correct_option, 'correct_text', s.correct_text,
        'explanation', s.explanation, 'is_time_sensitive', s.is_time_sensitive,
        'time_sensitive_note', s.time_sensitive_note,
        'answer_corrected', s.answer_updated_at is not null and s.answer_updated_at > a.submitted_at,
        'answer_updated_at', s.answer_updated_at,
        'my_vote', (select v.vote from public.question_votes v where v.user_id = auth.uid() and v.question_id = s.question_id),
        'my_challenge_open', exists (select 1 from public.challenges c
                                    where c.user_id = auth.uid() and c.question_id = s.question_id and c.status = 'open')
      ) order by s.pos) from public._score_quiz(a.quiz_id, v_answers) s), '[]'::jsonb));
end $$;

-- Guests: graded on the spot, nothing is stored except a tally.
create function public.grade_guest_attempt(p_quiz_id uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare z public.quizzes;
begin
  select * into z from public.quizzes where id = p_quiz_id and status = 'released';
  if not found then raise exception 'Quiz not found' using errcode = 'P0002'; end if;
  update public.quizzes set guest_attempts = guest_attempts + 1 where id = p_quiz_id;
  return jsonb_build_object(
    'quiz', jsonb_build_object('id', z.id, 'title', z.title),
    'score', (select coalesce(sum(earned), 0) from public._score_quiz(p_quiz_id, coalesce(p_answers, '{}'))),
    'max_score', (select coalesce(sum(marks_correct), 0) from public._score_quiz(p_quiz_id, coalesce(p_answers, '{}'))),
    'correct', (select count(*) filter (where is_correct) from public._score_quiz(p_quiz_id, coalesce(p_answers, '{}'))),
    'wrong', (select count(*) filter (where is_answered and not is_correct) from public._score_quiz(p_quiz_id, coalesce(p_answers, '{}'))),
    'unattempted', (select count(*) filter (where not is_answered) from public._score_quiz(p_quiz_id, coalesce(p_answers, '{}'))),
    'questions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.question_id, 'position', s.pos, 'type', s.type, 'body', s.body, 'image_path', s.image_path,
        'options', s.options, 'marks_correct', s.marks_correct, 'marks_wrong', s.marks_wrong,
        'your_answer', s.your_answer, 'is_answered', s.is_answered, 'is_correct', s.is_correct,
        'earned', s.earned, 'correct_option', s.correct_option, 'correct_text', s.correct_text,
        'explanation', s.explanation, 'is_time_sensitive', s.is_time_sensitive,
        'time_sensitive_note', s.time_sensitive_note) order by s.pos)
      from public._score_quiz(p_quiz_id, coalesce(p_answers, '{}')) s), '[]'::jsonb));
end $$;

-- =====================================================================
-- challenges
-- =====================================================================
create function public.create_challenge(p_question_id uuid, p_quiz_id uuid, p_proposed_answer text,
                                        p_description jsonb, p_proof_link text, p_files jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare t public.question_type; v_id uuid; f jsonb; v_n int := coalesce(jsonb_array_length(p_files), 0);
        v_link text := nullif(btrim(p_proof_link), ''); v_ans text := btrim(p_proposed_answer);
begin
  if auth.uid() is null then raise exception 'Sign in to challenge an answer' using errcode = '28000'; end if;
  if not exists (select 1 from public.attempts where user_id = auth.uid() and quiz_id = p_quiz_id and status = 'submitted') then
    raise exception 'Submit the quiz first' using errcode = 'P0001'; end if;
  select q.type into t from public.quiz_questions qq join public.questions q on q.id = qq.question_id
    where qq.quiz_id = p_quiz_id and qq.question_id = p_question_id;
  if t is null then raise exception 'Question is not part of this quiz' using errcode = 'P0001'; end if;
  if coalesce(v_ans, '') = '' then raise exception 'Propose an answer' using errcode = '22023'; end if;
  if t = 'mcq' and v_ans !~ '^[0-3]$' then raise exception 'Pick one of the four options' using errcode = '22023'; end if;
  if p_description is null or jsonb_typeof(p_description) <> 'object' then
    raise exception 'Explain why you think so' using errcode = '22023'; end if;
  if v_n = 0 and v_link is null then raise exception 'Add a file or a link as proof' using errcode = '22023'; end if;
  if v_n > 3 then raise exception 'At most 3 files' using errcode = '22023'; end if;
  if exists (select 1 from public.challenges where user_id = auth.uid() and question_id = p_question_id and status = 'open') then
    raise exception 'You already have an open challenge on this question' using errcode = 'P0001'; end if;

  insert into public.challenges (user_id, question_id, quiz_id, proposed_answer, description, proof_link)
    values (auth.uid(), p_question_id, p_quiz_id, v_ans, p_description, v_link) returning id into v_id;
  for f in select * from jsonb_array_elements(coalesce(p_files, '[]'::jsonb)) loop
    insert into public.challenge_files (challenge_id, path, mime, size_bytes)
      values (v_id, f ->> 'path', f ->> 'mime', (f ->> 'size')::int);
  end loop;
  return v_id;
end $$;

-- Admin decision. Accepting changes the key and rescores every stored attempt.
create function public.resolve_challenge(p_challenge_id uuid, p_decision public.challenge_status,
                                         p_new_correct_option smallint default null,
                                         p_new_accepted text[] default null,
                                         p_comment text default null,
                                         p_close_others boolean default false)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.challenges; o uuid; v_rescored int := 0;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_decision not in ('accepted', 'rejected') then raise exception 'Decision must be accepted or rejected' using errcode = '22023'; end if;
  select * into c from public.challenges where id = p_challenge_id and status = 'open';
  if not found then raise exception 'Challenge is not open' using errcode = 'P0002'; end if;

  if p_decision = 'accepted' then
    if p_new_correct_option is null and p_new_accepted is null then
      raise exception 'Say what the new correct answer is' using errcode = '22023'; end if;
    update public.question_answers set
        correct_option = coalesce(p_new_correct_option, correct_option),
        accepted_answers = coalesce(p_new_accepted, accepted_answers)
      where question_id = c.question_id;
    v_rescored := public.rescore_question(c.question_id);
  end if;

  perform public._finish_challenge(c.id, p_decision, p_comment);
  if p_close_others then
    for o in select id from public.challenges where question_id = c.question_id and status = 'open' loop
      perform public._finish_challenge(o, p_decision, p_comment);
    end loop;
  end if;
  return jsonb_build_object('rescored', v_rescored);
end $$;

-- Re-grades every stored result that includes this question. Call after changing a key.
create function public.rescore_question(p_question_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare a uuid; n int := 0;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  for a in select at.id from public.attempts at
           where at.status = 'submitted'
             and exists (select 1 from public.quiz_questions qq where qq.quiz_id = at.quiz_id and qq.question_id = p_question_id)
  loop
    perform public._finalize_attempt(a);
    n := n + 1;
  end loop;
  return n;
end $$;

-- Cleans up decided challenges. Returns proof file paths so the website can delete the files too.
create function public.purge_resolved_challenges(p_all boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_paths text[]; v_n int;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select coalesce(array_agg(f.path), '{}') into v_paths
    from public.challenge_files f join public.challenges c on c.id = f.challenge_id
    where c.status <> 'open' and (p_all or c.purge_at <= now());
  with d as (delete from public.challenges where status <> 'open' and (p_all or purge_at <= now()) returning 1)
    select count(*) into v_n from d;
  return jsonb_build_object('deleted', v_n, 'paths', to_jsonb(v_paths));
end $$;

-- Learner notices: mark as seen (starts the 24 hour clock), and remove the expired ones.
create function public.mark_notices_seen() returns void
language sql security definer set search_path = public as $$
  update public.challenge_notices set seen_at = now(), purge_at = now() + interval '24 hours'
    where user_id = auth.uid() and seen_at is null
$$;
create function public.purge_my_notices() returns void
language sql security definer set search_path = public as $$
  delete from public.challenge_notices where user_id = auth.uid() and purge_at <= now()
$$;

-- =====================================================================
-- votes, feedback, usage, account
-- =====================================================================
create function public.set_vote(p_question_id uuid, p_vote smallint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in to vote' using errcode = '28000'; end if;
  if not exists (select 1 from public.attempts a join public.quiz_questions qq on qq.quiz_id = a.quiz_id
                 where a.user_id = auth.uid() and a.status = 'submitted' and qq.question_id = p_question_id) then
    raise exception 'You can vote after you have submitted a quiz with this question' using errcode = 'P0001';
  end if;
  if p_vote = 0 then
    delete from public.question_votes where user_id = auth.uid() and question_id = p_question_id;
  elsif p_vote in (-1, 1) then
    insert into public.question_votes (user_id, question_id, vote) values (auth.uid(), p_question_id, p_vote)
      on conflict (user_id, question_id) do update set vote = excluded.vote;
  else
    raise exception 'Vote must be -1, 0 or 1' using errcode = '22023';
  end if;
end $$;

create function public.submit_feedback(p_quiz_id uuid, p_rating smallint, p_comment jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in to send feedback' using errcode = '28000'; end if;
  insert into public.feedback (user_id, quiz_id, rating, comment) values (auth.uid(), p_quiz_id, p_rating, p_comment);
end $$;

-- Where a question is used, and how many stored results a key change would rescore.
create function public.get_question_usage(p_question_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'quiz_id', z.id, 'title', z.title, 'status', z.status, 'created_at', z.created_at,
      'released_at', z.released_at, 'position', qq.position,
      'marks_correct', qq.marks_correct, 'marks_wrong', qq.marks_wrong,
      'attempts', (select count(*) from public.attempts a where a.quiz_id = z.id and a.status = 'submitted'))
      order by z.created_at desc)
    from public.quiz_questions qq join public.quizzes z on z.id = qq.quiz_id
    where qq.question_id = p_question_id), '[]'::jsonb);
end $$;

-- Deletes the signed-in user and everything stored about them.
-- The website removes the user's proof files from storage first.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '28000'; end if;
  if public.is_admin() and (select count(*) from public.profiles where role = 'admin') = 1 then
    raise exception 'You are the only admin. Make someone else an admin first.' using errcode = 'P0001'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- =====================================================================
-- who may call what
-- =====================================================================
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.is_admin(), public.normalize_answer(text) to anon, authenticated;
grant execute on function public.ping(), public.get_quiz_paper(uuid),
                           public.grade_guest_attempt(uuid, jsonb) to anon, authenticated;
grant execute on function
  public.get_my_quiz_state(uuid), public.start_attempt(uuid),
  public.lock_answer(uuid, uuid, text, timestamptz), public.submit_attempt(uuid),
  public.get_attempt_review(uuid), public.create_challenge(uuid, uuid, text, jsonb, text, jsonb),
  public.resolve_challenge(uuid, public.challenge_status, smallint, text[], text, boolean),
  public.rescore_question(uuid), public.purge_resolved_challenges(boolean),
  public.mark_notices_seen(), public.purge_my_notices(),
  public.set_vote(uuid, smallint), public.submit_feedback(uuid, smallint, jsonb),
  public.get_question_usage(uuid), public.delete_my_account()
  to authenticated;
