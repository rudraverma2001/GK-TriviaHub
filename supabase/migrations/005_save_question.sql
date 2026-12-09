-- GK & Trivia Hub, migration 005: saving a question in one safe step.
-- Run once, after 004. The admin screens use it so a question, its answer key and its tags
-- are saved together (all or nothing), and stored results are rescored when the key changes.

create function public.save_question(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := nullif(p ->> 'id', '')::uuid;
  v_old public.question_answers;
  v_new_opt smallint := nullif(p ->> 'correct_option', '')::smallint;
  v_new_acc text[] := case when jsonb_typeof(p -> 'accepted_answers') = 'array'
                           then array(select jsonb_array_elements_text(p -> 'accepted_answers')) end;
  v_status public.question_status := (p ->> 'status')::public.question_status;
  v_key_changed boolean := false;
  v_rescored int := 0;
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;

  if v_status = 'draft' and v_id is not null and exists (
       select 1 from public.quiz_questions qq join public.quizzes z on z.id = qq.quiz_id
       where qq.question_id = v_id and z.status <> 'draft') then
    raise exception 'This question is in a released quiz, so it cannot go back to a draft.' using errcode = 'P0001';
  end if;
  if v_status = 'saved' then
    if (p ->> 'type') = 'mcq' and v_new_opt is null then
      raise exception 'Choose the correct option.' using errcode = '22023'; end if;
    if (p ->> 'type') = 'one_word' and coalesce(array_length(v_new_acc, 1), 0) = 0 then
      raise exception 'Add the correct answer.' using errcode = '22023'; end if;
  end if;

  if v_id is null then
    insert into public.questions (type, body, body_text, image_path, options, difficulty, category_id, status, created_by)
    values ((p ->> 'type')::public.question_type, p -> 'body', coalesce(p ->> 'body_text', ''),
            nullif(p ->> 'image_path', ''), case when jsonb_typeof(p -> 'options') = 'array' then p -> 'options' end,
            (p ->> 'difficulty')::public.difficulty, nullif(p ->> 'category_id', '')::uuid, v_status, auth.uid())
    returning id into v_id;
  else
    select * into v_old from public.question_answers where question_id = v_id;
    update public.questions set
        type = (p ->> 'type')::public.question_type, body = p -> 'body', body_text = coalesce(p ->> 'body_text', ''),
        image_path = nullif(p ->> 'image_path', ''),
        options = case when jsonb_typeof(p -> 'options') = 'array' then p -> 'options' end,
        difficulty = (p ->> 'difficulty')::public.difficulty, category_id = nullif(p ->> 'category_id', '')::uuid,
        status = v_status
      where id = v_id;
    if not found then raise exception 'Question not found' using errcode = 'P0002'; end if;
    v_key_changed := v_old.question_id is not null and
      (v_old.correct_option is distinct from v_new_opt or v_old.accepted_answers is distinct from v_new_acc);
  end if;

  insert into public.question_answers (question_id, correct_option, accepted_answers, explanation, is_time_sensitive, time_sensitive_note)
  values (v_id, v_new_opt, v_new_acc,
          case when p -> 'explanation' is null or jsonb_typeof(p -> 'explanation') = 'null' then null else p -> 'explanation' end,
          coalesce((p ->> 'is_time_sensitive')::boolean, false), nullif(p ->> 'time_sensitive_note', ''))
  on conflict (question_id) do update set
    correct_option = excluded.correct_option, accepted_answers = excluded.accepted_answers,
    explanation = excluded.explanation, is_time_sensitive = excluded.is_time_sensitive,
    time_sensitive_note = excluded.time_sensitive_note;

  -- tags: keep exactly the ones sent
  delete from public.question_tags where question_id = v_id
    and tag_id not in (select (jsonb_array_elements_text(coalesce(p -> 'tag_ids', '[]'::jsonb)))::uuid);
  insert into public.question_tags (question_id, tag_id)
    select v_id, (jsonb_array_elements_text(coalesce(p -> 'tag_ids', '[]'::jsonb)))::uuid
    on conflict do nothing;

  if v_key_changed then v_rescored := public.rescore_question(v_id); end if;
  return jsonb_build_object('id', v_id, 'rescored', v_rescored);
end $$;

revoke all on function public.save_question(jsonb) from public, anon, authenticated;
grant execute on function public.save_question(jsonb) to authenticated;
