-- GK & Trivia Hub, migration 006: saving a quiz and its question list in one safe step.
-- Run once, after 005. The quiz builder uses it so the quiz details and the ordered
-- question list are saved together (all or nothing).
-- While a quiz is a draft, its questions, order and marks are replaced by what is sent.
-- After release, only the details (title, description, timer, category, collection) can change;
-- the existing guards keep marks, order and questions locked.

-- Questions written inside a quiz and kept "only in this quiz" are removed once no quiz uses them
-- (after a quiz is deleted, or after the question is taken out of a draft).
create function public._purge_orphan_questions() returns void
language sql security definer set search_path = public as $$
  delete from public.questions q
  where q.in_bank = false and not exists (select 1 from public.quiz_questions qq where qq.question_id = q.id);
$$;
revoke all on function public._purge_orphan_questions() from public, anon, authenticated;

create function public.purge_orphans_after_quiz_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public._purge_orphan_questions(); return null; end $$;
create trigger quizzes_purge_orphans after delete on public.quizzes
  for each statement execute function public.purge_orphans_after_quiz_delete();

create function public.save_quiz(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_status public.quiz_status;
  r jsonb;
  i int := 0;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;

  if v_id is null then
    insert into public.quizzes (title, description, category_id, collection_id, duration_minutes)
    values (btrim(coalesce(p ->> 'title', '')), coalesce(p ->> 'description', ''),
            nullif(p ->> 'category_id', '')::uuid, nullif(p ->> 'collection_id', '')::uuid,
            coalesce((p ->> 'duration_minutes')::int, 30))
    returning id, status into v_id, v_status;
  else
    select status into v_status from public.quizzes where id = v_id for update;
    if not found then raise exception 'Quiz not found' using errcode = 'P0002'; end if;
    update public.quizzes set
        title = btrim(coalesce(p ->> 'title', '')), description = coalesce(p ->> 'description', ''),
        category_id = nullif(p ->> 'category_id', '')::uuid, collection_id = nullif(p ->> 'collection_id', '')::uuid,
        duration_minutes = coalesce((p ->> 'duration_minutes')::int, duration_minutes)
      where id = v_id;
  end if;

  if v_status = 'draft' then
    delete from public.quiz_questions where quiz_id = v_id;
    for r in select * from jsonb_array_elements(coalesce(p -> 'questions', '[]'::jsonb)) loop
      i := i + 1;
      insert into public.quiz_questions (quiz_id, question_id, position, marks_correct, marks_wrong)
      values (v_id, (r ->> 'question_id')::uuid, i,
              coalesce((r ->> 'marks_correct')::numeric, 1), coalesce((r ->> 'marks_wrong')::numeric, 0));
    end loop;
  end if;
  perform public._purge_orphan_questions();
  return v_id;
end $$;

revoke all on function public.save_quiz(jsonb) from public, anon, authenticated;
grant execute on function public.save_quiz(jsonb) to authenticated;
