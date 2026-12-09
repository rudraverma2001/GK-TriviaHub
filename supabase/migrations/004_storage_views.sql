-- GK & Trivia Hub, migration 004: file storage rules and read-only summaries.
-- Run once, after 003.

-- ---------- storage buckets ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('question-images', 'question-images', true, 2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('challenge-proofs', 'challenge-proofs', false, 2097152, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- question images: anyone can view, only admins can add, replace or remove
create policy "question images are public" on storage.objects for select
  using (bucket_id = 'question-images');
create policy "admins manage question images" on storage.objects for all to authenticated
  using (bucket_id = 'question-images' and public.is_admin())
  with check (bucket_id = 'question-images' and public.is_admin());

-- proofs: a signed-in user may add files only inside a folder named with their own id
create policy "users add their own proofs" on storage.objects for insert to authenticated
  with check (bucket_id = 'challenge-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "owner or admin reads proofs" on storage.objects for select to authenticated
  using (bucket_id = 'challenge-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "owner or admin deletes proofs" on storage.objects for delete to authenticated
  using (bucket_id = 'challenge-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------- what the learner home shows (released quizzes only, no answers) ----------
create view public.quiz_cards as
select z.id, z.title, z.description, z.duration_minutes, z.released_at,
       z.category_id, c.name as category_name, z.collection_id,
       count(qq.question_id)::int as question_count,
       coalesce(sum(qq.marks_correct), 0) as total_marks
from public.quizzes z
left join public.categories c on c.id = z.category_id
left join public.quiz_questions qq on qq.quiz_id = z.id
where z.status = 'released'
group by z.id, c.name;
grant select on public.quiz_cards to anon, authenticated;

-- ---------- admin summaries (they follow the caller's rights, so learners see nothing) ----------
create view public.question_usage with (security_invoker = true) as
select qq.question_id, z.id as quiz_id, z.title, z.status, z.created_at, z.released_at, qq.position
from public.quiz_questions qq join public.quizzes z on z.id = qq.quiz_id;

-- completion = finished attempts out of attempts that were started and are no longer running
create view public.quiz_insights with (security_invoker = true) as
select z.id as quiz_id, z.title, z.status, z.signed_in_attempts, z.guest_attempts,
       count(a.id) filter (where a.status = 'submitted')::int as submitted_attempts,
       round(avg(case when a.max_score > 0 then a.score / a.max_score * 100 end)
             filter (where a.status = 'submitted'), 1) as avg_score_pct,
       round(100.0 * count(a.id) filter (where a.status = 'submitted')
             / nullif(count(a.id) filter (where a.status = 'submitted' or a.deadline_at < now()), 0), 0) as completion_pct
from public.quizzes z left join public.attempts a on a.quiz_id = z.id
group by z.id;

create view public.question_insights with (security_invoker = true) as
select qq.quiz_id, qq.question_id,
       count(a.id)::int as attempts,
       count(aa.question_id)::int as answered,
       count(*) filter (where aa.is_correct)::int as correct,
       (select count(*) from public.question_votes v where v.question_id = qq.question_id and v.vote = 1)::int as thumbs_up,
       (select count(*) from public.question_votes v where v.question_id = qq.question_id and v.vote = -1)::int as thumbs_down,
       (select count(*) from public.challenges ch where ch.question_id = qq.question_id and ch.status = 'open')::int as open_challenges
from public.quiz_questions qq
left join public.attempts a on a.quiz_id = qq.quiz_id and a.status = 'submitted'
left join public.attempt_answers aa on aa.attempt_id = a.id and aa.question_id = qq.question_id
group by qq.quiz_id, qq.question_id;

grant select on public.question_usage, public.quiz_insights, public.question_insights to authenticated;
