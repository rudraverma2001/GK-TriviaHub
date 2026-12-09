-- OPTIONAL: a small sample quiz so you can try the learner side before the admin screens exist.
-- Run it once in the SQL Editor. To remove it later, run the three lines at the bottom.

do $$
declare
  cat_science uuid; cat_gk uuid; col_short uuid; qz uuid;
  q1 uuid; q2 uuid; q3 uuid; q4 uuid; q5 uuid; q6 uuid;
  -- helper: plain paragraph in the rich-text format
begin
  insert into public.categories (name) values ('Science') on conflict (name) do update set name = excluded.name returning id into cat_science;
  insert into public.categories (name) values ('General knowledge') on conflict (name) do update set name = excluded.name returning id into cat_gk;
  insert into public.collections (name, position) values ('Short quiz', 1) on conflict (name) do update set name = excluded.name returning id into col_short;

  insert into public.questions (type, body, body_text, options, difficulty, category_id, status) values
   ('mcq', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Which planet has the most confirmed moons?"}]}]}',
    'Which planet has the most confirmed moons?', '["Mars","Jupiter","Saturn","Neptune"]', 'medium', cat_science, 'saved') returning id into q1;
  insert into public.questions (type, body, body_text, options, difficulty, category_id, status) values
   ('mcq', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"What is the chemical symbol for gold?"}]}]}',
    'What is the chemical symbol for gold?', '["Ag","Au","Gd","Go"]', 'easy', cat_science, 'saved') returning id into q2;
  insert into public.questions (type, body, body_text, options, difficulty, category_id, status) values
   ('mcq', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Which city hosted the first modern Olympic Games in 1896, in a question with a deliberately long wording so you can check that long questions and long options fit nicely on every screen size?"}]}]}',
    'Which city hosted the first modern Olympic Games in 1896?', '["Athens, the capital city of Greece and the birthplace of the ancient Olympic Games","Paris","Rome","London"]', 'easy', cat_gk, 'saved') returning id into q3;
  insert into public.questions (type, body, body_text, options, difficulty, category_id, status) values
   ('one_word', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"What is the capital of Australia?"}]}]}',
    'What is the capital of Australia?', null, 'easy', cat_gk, 'saved') returning id into q4;
  insert into public.questions (type, body, body_text, options, difficulty, category_id, status) values
   ('one_word', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Which element has the chemical symbol Fe?"}]}]}',
    'Which element has the chemical symbol Fe?', null, 'easy', cat_science, 'saved') returning id into q5;
  insert into public.questions (type, body, body_text, options, difficulty, category_id, status) values
   ('mcq', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Which is the tallest building in the world?"}]}]}',
    'Which is the tallest building in the world?', '["Burj Khalifa","Shanghai Tower","Merdeka 118","Abraj Al-Bait"]', 'medium', cat_gk, 'saved') returning id into q6;

  insert into public.question_answers (question_id, correct_option, accepted_answers, explanation, is_time_sensitive, time_sensitive_note) values
   (q1, 2, null, '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","marks":[{"type":"bold"}],"text":"Saturn"},{"type":"text","text":" passed Jupiter after many new moons were confirmed."}]}]}', true, 'Moon counts change as new moons are confirmed. Check https://science.nasa.gov/solar-system/moons/ for the latest.'),
   (q2, 1, null, '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Au comes from the Latin word aurum."}]}]}', false, null),
   (q3, 0, null, null, false, null),
   (q4, null, array['Canberra'], '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"Sydney is bigger, but Canberra is the capital."}]}]}', false, null),
   (q5, null, array['Iron'], null, false, null),
   (q6, 0, null, null, true, 'Records get broken as new towers are built, so this may change.');

  insert into public.quizzes (title, description, category_id, collection_id, duration_minutes)
    values ('Sample: Quick GK round', 'Six easy questions to try out the site.', cat_gk, col_short, 5) returning id into qz;
  insert into public.quiz_questions (quiz_id, question_id, position, marks_correct, marks_wrong) values
    (qz, q1, 1, 2, 0.5), (qz, q2, 2, 1, 0), (qz, q3, 3, 1.5, 0.25), (qz, q4, 4, 2, 0.5), (qz, q5, 5, 1, 0), (qz, q6, 6, 1, 0.33);
  update public.quizzes set status = 'released' where id = qz;
end $$;

-- To remove the sample later (questions first would fail, so run these in this order):
--   delete from public.quizzes where title = 'Sample: Quick GK round';
--   delete from public.questions where body_text in ('Which planet has the most confirmed moons?','What is the chemical symbol for gold?','Which city hosted the first modern Olympic Games in 1896?','What is the capital of Australia?','Which element has the chemical symbol Fe?','Which is the tallest building in the world?');
