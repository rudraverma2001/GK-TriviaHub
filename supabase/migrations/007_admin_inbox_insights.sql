-- Stage 6: admin inbox (unread feedback) and the Insights numbers. Safe to run once.

alter table public.feedback add column if not exists read_at timestamptz;
create index if not exists feedback_unread_idx on public.feedback (created_at) where read_at is null;

-- Admin marks feedback as read (all of it, or only the given ids).
create or replace function public.mark_feedback_read(p_ids uuid[] default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  update public.feedback set read_at = now() where read_at is null and (p_ids is null or id = any (p_ids));
end $$;

-- Numbers for the Insights page, in one call.
create or replace function public.get_insights() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  select jsonb_build_object(
    'totals', jsonb_build_object(
      'learners', (select count(*) from public.profiles where role = 'learner'),
      'released_quizzes', (select count(*) from public.quizzes where status = 'released'),
      'signed_in_attempts', (select coalesce(sum(signed_in_attempts), 0) from public.quizzes),
      'guest_attempts', (select coalesce(sum(guest_attempts), 0) from public.quizzes),
      'avg_rating', (select round(avg(rating)::numeric, 2) from public.feedback),
      'feedback_count', (select count(*) from public.feedback)),
    'quizzes', coalesce((select jsonb_agg(q order by q.created_at desc) from (
        select z.id, z.title, z.status, z.created_at, z.signed_in_attempts, z.guest_attempts,
               (select round(avg(a.score / nullif(a.max_score, 0)) * 100, 1) from public.attempts a
                 where a.quiz_id = z.id and a.status = 'submitted') as avg_percent,
               (select round(avg(f.rating)::numeric, 2) from public.feedback f where f.quiz_id = z.id) as avg_rating,
               (select count(*) from public.feedback f where f.quiz_id = z.id) as feedback_count
        from public.quizzes z) q), '[]'::jsonb),
    'questions', coalesce((select jsonb_agg(r order by r.percent_correct, r.answered desc) from (
        select qs.id, qs.body_text, qs.difficulty, s.answered, s.correct,
               round(100.0 * s.correct / s.answered, 1) as percent_correct,
               (select count(*) from public.question_votes v where v.question_id = qs.id and v.vote = 1) as thumbs_up,
               (select count(*) from public.question_votes v where v.question_id = qs.id and v.vote = -1) as thumbs_down
        from public.questions qs
        join (select aa.question_id, count(*) as answered, count(*) filter (where aa.is_correct) as correct
                from public.attempt_answers aa join public.attempts at on at.id = aa.attempt_id and at.status = 'submitted'
               group by aa.question_id having count(*) >= 1) s on s.question_id = qs.id
        order by 100.0 * s.correct / s.answered, s.answered desc
        limit 100) r), '[]'::jsonb)
  ) into result;
  return result;
end $$;

revoke all on function public.mark_feedback_read(uuid[]), public.get_insights() from public, anon, authenticated;
grant execute on function public.mark_feedback_read(uuid[]), public.get_insights() to authenticated;
