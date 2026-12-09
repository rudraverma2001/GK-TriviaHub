-- Run this ONLY AFTER you have signed up once on the website with your own email.
-- 1. Replace the email below with the one you signed up with.
-- 2. Keep this file out of the repo if you edit it (it is only for your own use).
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'PUT-YOUR-EMAIL-HERE');
-- Check: this should show one row with role = admin.
select p.role, u.email from public.profiles p join auth.users u on u.id = p.id where p.role = 'admin';
