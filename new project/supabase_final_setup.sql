-- =========================================================
-- ANDROMEDA ESHS ACADEMY / CONSULT — FINAL SUPABASE SETUP
-- Run once in Supabase SQL Editor as project owner.
-- =========================================================

-- -------------------------
-- PROFILE FIELDS
-- -------------------------
alter table public.profiles add column if not exists student_number text;
alter table public.profiles add column if not exists gender text;
alter table public.profiles add column if not exists dob date;
alter table public.profiles add column if not exists country text;
alter table public.profiles add column if not exists organisation text;
alter table public.profiles add column if not exists avatar_url text;
create unique index if not exists profiles_student_number_uidx on public.profiles(student_number) where student_number is not null;

create sequence if not exists public.aec_student_number_seq start 1;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  generated_student_number text;
begin
  generated_student_number := 'AEC-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.aec_student_number_seq')::text, 4, '0');
  insert into public.profiles (
    id, full_name, email, phone, location, education_level, qualification, occupation,
    gender, dob, country, organisation, role, student_number
  ) values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    new.email,
    new.raw_user_meta_data->>'phone',
    new.raw_user_meta_data->>'location',
    new.raw_user_meta_data->>'education_level',
    new.raw_user_meta_data->>'qualification',
    new.raw_user_meta_data->>'occupation',
    new.raw_user_meta_data->>'gender',
    nullif(new.raw_user_meta_data->>'dob','')::date,
    new.raw_user_meta_data->>'country',
    new.raw_user_meta_data->>'organisation',
    'student',
    generated_student_number
  )
  on conflict (id) do update set
    full_name = coalesce(nullif(excluded.full_name,''), profiles.full_name),
    email = coalesce(excluded.email, profiles.email),
    phone = coalesce(excluded.phone, profiles.phone),
    location = coalesce(excluded.location, profiles.location),
    education_level = coalesce(excluded.education_level, profiles.education_level),
    qualification = coalesce(excluded.qualification, profiles.qualification),
    occupation = coalesce(excluded.occupation, profiles.occupation),
    gender = coalesce(excluded.gender, profiles.gender),
    dob = coalesce(excluded.dob, profiles.dob),
    country = coalesce(excluded.country, profiles.country),
    organisation = coalesce(excluded.organisation, profiles.organisation),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.certificates add column if not exists certificate_file_url text;

-- -------------------------
-- PAYMENTS
-- -------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid,
  course_id uuid,
  student_name text,
  student_email text,
  course_name text,
  amount numeric,
  payment_method text,
  reference text,
  status text default 'pending',
  proof_url text,
  notes text,
  verified_at timestamptz,
  verified_by uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.payments add column if not exists student_id uuid;
alter table public.payments add column if not exists course_id uuid;
alter table public.payments add column if not exists student_name text;
alter table public.payments add column if not exists student_email text;
alter table public.payments add column if not exists course_name text;
alter table public.payments add column if not exists amount numeric;
alter table public.payments add column if not exists payment_method text;
alter table public.payments add column if not exists reference text;
alter table public.payments add column if not exists status text default 'pending';
alter table public.payments add column if not exists proof_url text;
alter table public.payments add column if not exists notes text;
alter table public.payments add column if not exists verified_at timestamptz;
alter table public.payments add column if not exists verified_by uuid;
alter table public.payments add column if not exists created_at timestamptz default now();
alter table public.payments add column if not exists updated_at timestamptz default now();
create index if not exists payments_student_id_idx on public.payments(student_id);
create index if not exists payments_course_id_idx on public.payments(course_id);
create index if not exists payments_status_idx on public.payments(status);

alter table public.enrollments add column if not exists payment_id uuid;

-- -------------------------
-- ADMIN CHECK
-- -------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and lower(trim(coalesce(p.role,''))) in ('admin','administrator')
  );
$$;
grant execute on function public.is_admin() to authenticated;

-- -------------------------
-- RLS / POLICIES
-- -------------------------
alter table public.profiles enable row level security;
alter table public.courses enable row level security;
alter table public.enrollments enable row level security;
alter table public.payments enable row level security;
alter table public.certificates enable row level security;

-- Admin full access to application tables.
do $$
declare t text;
begin
  foreach t in array array['profiles','courses','course_modules','module_questions','module_videos','module_documents','assessments','questions','assessment_attempts','enrollments','payments','certificates'] loop
    execute format('drop policy if exists "admin_full_access" on public.%I', t);
    execute format('create policy "admin_full_access" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- Student profile.
drop policy if exists "student_profile_select" on public.profiles;
create policy "student_profile_select" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
drop policy if exists "student_profile_update" on public.profiles;
create policy "student_profile_update" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- Courses are visible to logged-in learners.
drop policy if exists "authenticated_courses_select" on public.courses;
create policy "authenticated_courses_select" on public.courses for select to authenticated using (true);

-- Enrolments.
drop policy if exists "student_enrollments_select" on public.enrollments;
create policy "student_enrollments_select" on public.enrollments for select to authenticated using (student_id = auth.uid() or public.is_admin());
drop policy if exists "student_enrollments_insert" on public.enrollments;
create policy "student_enrollments_insert" on public.enrollments for insert to authenticated with check (student_id = auth.uid() or public.is_admin());
drop policy if exists "student_enrollments_update" on public.enrollments;
create policy "student_enrollments_update" on public.enrollments for update to authenticated using (student_id = auth.uid() or public.is_admin()) with check (student_id = auth.uid() or public.is_admin());

-- Student payment submissions and history.
drop policy if exists "student_payments_select" on public.payments;
create policy "student_payments_select" on public.payments for select to authenticated using (student_id = auth.uid() or public.is_admin());
drop policy if exists "student_payments_insert" on public.payments;
create policy "student_payments_insert" on public.payments for insert to authenticated with check (student_id = auth.uid() or public.is_admin());
drop policy if exists "student_payments_update" on public.payments;
create policy "student_payments_update" on public.payments for update to authenticated using (student_id = auth.uid() or public.is_admin()) with check (student_id = auth.uid() or public.is_admin());

-- Learning content access.
drop policy if exists "student_modules_select" on public.course_modules;
create policy "student_modules_select" on public.course_modules for select to authenticated using (public.is_admin() or exists (select 1 from public.enrollments e where e.student_id = auth.uid() and e.course_id = course_modules.course_id and e.status = 'active'));
drop policy if exists "student_module_videos_select" on public.module_videos;
create policy "student_module_videos_select" on public.module_videos for select to authenticated using (public.is_admin() or exists (select 1 from public.course_modules m join public.enrollments e on e.course_id=m.course_id where m.id=module_videos.module_id and e.student_id=auth.uid() and e.status='active'));
drop policy if exists "student_module_documents_select" on public.module_documents;
create policy "student_module_documents_select" on public.module_documents for select to authenticated using (public.is_admin() or exists (select 1 from public.course_modules m join public.enrollments e on e.course_id=m.course_id where m.id=module_documents.module_id and e.student_id=auth.uid() and e.status='active'));
drop policy if exists "student_module_questions_select" on public.module_questions;
create policy "student_module_questions_select" on public.module_questions for select to authenticated using (public.is_admin() or exists (select 1 from public.course_modules m join public.enrollments e on e.course_id=m.course_id where m.id=module_questions.module_id and e.student_id=auth.uid() and e.status='active'));
drop policy if exists "student_assessments_select" on public.assessments;
create policy "student_assessments_select" on public.assessments for select to authenticated using (public.is_admin() or exists (select 1 from public.enrollments e where e.course_id=assessments.course_id and e.student_id=auth.uid() and e.status='active'));
drop policy if exists "student_questions_select" on public.questions;
create policy "student_questions_select" on public.questions for select to authenticated using (public.is_admin() or exists (select 1 from public.assessments a join public.enrollments e on e.course_id=a.course_id where a.id=questions.assessment_id and e.student_id=auth.uid() and e.status='active'));
drop policy if exists "student_attempts_select" on public.assessment_attempts;
create policy "student_attempts_select" on public.assessment_attempts for select to authenticated using (student_id=auth.uid() or public.is_admin());
drop policy if exists "student_attempts_insert" on public.assessment_attempts;
create policy "student_attempts_insert" on public.assessment_attempts for insert to authenticated with check (student_id=auth.uid() or public.is_admin());

-- Certificates.
drop policy if exists "student_certificates_select" on public.certificates;
create policy "student_certificates_select" on public.certificates for select to authenticated using (student_id=auth.uid() or public.is_admin());

-- -------------------------
-- PROFILE IMAGE STORAGE
-- -------------------------
insert into storage.buckets (id, name, public)
values ('avatars','avatars',true)
on conflict (id) do update set public=true;

drop policy if exists "avatar_public_read" on storage.objects;
create policy "avatar_public_read" on storage.objects for select using (bucket_id='avatars');
drop policy if exists "avatar_owner_insert" on storage.objects;
create policy "avatar_owner_insert" on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar_owner_update" on storage.objects;
create policy "avatar_owner_update" on storage.objects for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id='avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "avatar_owner_delete" on storage.objects;
create policy "avatar_owner_delete" on storage.objects for delete to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- -------------------------
update public.profiles set role='student' where role is null or trim(role)='';

-- -------------------------
-- BACKFILL STUDENT NUMBERS
-- -------------------------
do $$
declare r record;
begin
  for r in select id from public.profiles where lower(coalesce(role,'student'))='student' and student_number is null order by created_at, id loop
    update public.profiles set student_number='AEC-' || to_char(coalesce(created_at,now()),'YYYY') || '-' || lpad(nextval('public.aec_student_number_seq')::text,4,'0') where id=r.id;
  end loop;
end $$;


-- =========================================================
-- COURSE CODES, CERTIFICATE TEMPLATES & VACANCIES
-- =========================================================
alter table public.courses add column if not exists course_code text;
alter table public.courses add column if not exists academy_code text;
alter table public.courses add column if not exists consult_code text;
alter table public.courses add column if not exists level text;
alter table public.courses add column if not exists duration text;
alter table public.courses add column if not exists certificate_template_url text;
alter table public.courses add column if not exists sort_order integer;
alter table public.certificates add column if not exists certificate_code text;

insert into storage.buckets (id,name,public) values ('certificate-templates','certificate-templates',true) on conflict (id) do update set public=true;
drop policy if exists "certificate_template_public_read" on storage.objects;
create policy "certificate_template_public_read" on storage.objects for select using (bucket_id='certificate-templates');
drop policy if exists "certificate_template_admin_insert" on storage.objects;
create policy "certificate_template_admin_insert" on storage.objects for insert to authenticated with check (bucket_id='certificate-templates' and public.is_admin());
drop policy if exists "certificate_template_admin_update" on storage.objects;
create policy "certificate_template_admin_update" on storage.objects for update to authenticated using (bucket_id='certificate-templates' and public.is_admin()) with check (bucket_id='certificate-templates' and public.is_admin());

create table if not exists public.vacancies (id uuid primary key default gen_random_uuid(), title text not null, description text, deadline date, google_form_url text not null, status text not null default 'draft' check(status in ('draft','published','closed')), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
alter table public.vacancies enable row level security;
drop policy if exists "vacancies_public_read" on public.vacancies;
create policy "vacancies_public_read" on public.vacancies for select to anon,authenticated using(status='published');
drop policy if exists "vacancies_admin_full_access" on public.vacancies;
create policy "vacancies_admin_full_access" on public.vacancies for all to authenticated using(public.is_admin()) with check(public.is_admin());

create or replace function public.admin_delete_course(p_course_id uuid) returns boolean language plpgsql security definer set search_path=public as $$
declare deleted_count bigint;
begin
 if not public.is_admin() then raise exception 'Administrator access required'; end if;
 delete from assessment_attempts where assessment_id in (select id from assessments where course_id=p_course_id);
 delete from questions where assessment_id in (select id from assessments where course_id=p_course_id);
 delete from module_questions where module_id in (select id from course_modules where course_id=p_course_id);
 delete from module_videos where module_id in (select id from course_modules where course_id=p_course_id);
 delete from module_documents where module_id in (select id from course_modules where course_id=p_course_id);
 delete from assessments where course_id=p_course_id;
 delete from course_modules where course_id=p_course_id;
 delete from enrollments where course_id=p_course_id;
 delete from payments where course_id=p_course_id;
 delete from certificates where course_id=p_course_id;
 delete from courses where id=p_course_id;
 get diagnostics deleted_count = row_count;
 return deleted_count > 0;
end;$$;
grant execute on function public.admin_delete_course(uuid) to authenticated;

-- Official 17-course catalogue supplied for the project.
do $$
declare r record;
  n integer := 0;
begin
 for r in select * from (values
 ('Occupational Safety and Health','OSH','AEA-OSH-001','AEC-OSH-001',30000,14,8),('Fire Safety Management','FSM','AEA-FSM-001','AEC-FSM-001',30000,14,8),('Environmental Management and Sustainability','EMS','AEA-EMS-001','AEC-EMS-001',30000,14,8),('ESG and Corporate Sustainability','ESG','AEA-ESG-001','AEC-ESG-001',30000,14,8),('Environmental and Social Safeguards','ESS','AEA-ESS-001','AEC-ESS-001',30000,14,8),('Waste Management','WM','AEA-WM-001','AEC-WM-001',30000,14,8),('Project Management Fundamentals','PMF','AEA-PMF-001','AEC-PMF-001',30000,14,8),('Quality Management Fundamentals','QMF','AEA-QMF-001','AEC-QMF-001',30000,14,8),('Climate Change and Climate Action','CCA','AEA-CCA-001','AEC-CCA-001',30000,14,8),('Carbon Management and Carbon Markets','CMCM','AEA-CMCM-001','AEC-CMCM-001',30000,14,8),('Incident Reporting and Accident Investigation','IRAI','AEA-IRAI-001','AEC-IRAI-001',25000,14,8),('Hazard Identification and Risk Assessment (HIRA)','HIRA','AEA-HIRA-001','AEC-HIRA-001',25000,14,8),('Electrical Safety Awareness','ESA','AEA-ESA-001','AEC-ESA-001',15000,6,6),('Fire Safety Awareness','FSA','AEA-FSA-001','AEC-FSA-001',15000,6,6),('Working at Height Awareness','WAHA','AEA-WAHA-001','AEC-WAHA-001',20000,7,7),('Manual Handling and Ergonomic Safety','MHES','AEA-MHES-001','AEC-MHES-001',15000,7,7),('Leadership and Professional Skills','LPS','AEA-LPS-001','AEC-LPS-001',25000,14,8)) as x(title,code,academy,consult,price,hours,mods) loop
  n := n + 1;
  if exists(select 1 from courses where lower(title)=lower(r.title)) then update courses set price=r.price,course_code=r.code,academy_code=r.academy,consult_code=r.consult,duration=r.hours::text||' Contact Hours',sort_order=n,status='published' where lower(title)=lower(r.title);
  else insert into courses(title,category,description,icon,price,status,course_code,academy_code,consult_code,level,duration) values(r.title,'Professional Training','Professional training programme offered by ANDROMEDA ESHS ACADEMY.','book-open',r.price,'published',r.code,r.academy,r.consult,'Professional',r.hours::text||' Contact Hours'); end if;
  update courses set sort_order=n where lower(title)=lower(r.title);
 end loop;
end $$;

-- =========================================================
-- COURSE EVALUATIONS
-- Final Assessment -> Course Evaluation -> Certificate
-- =========================================================
create table if not exists public.course_evaluations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null,
  course_id uuid not null,
  ratings jsonb not null default '{}'::jsonb,
  q18 text,
  q19 text,
  q20 text,
  submitted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id, course_id)
);

alter table public.course_evaluations enable row level security;

drop policy if exists "course_evaluations_student_select" on public.course_evaluations;
create policy "course_evaluations_student_select"
on public.course_evaluations for select to authenticated
using (student_id = auth.uid() or public.is_admin());

drop policy if exists "course_evaluations_student_insert" on public.course_evaluations;
create policy "course_evaluations_student_insert"
on public.course_evaluations for insert to authenticated
with check (student_id = auth.uid() or public.is_admin());

drop policy if exists "course_evaluations_student_update" on public.course_evaluations;
create policy "course_evaluations_student_update"
on public.course_evaluations for update to authenticated
using (student_id = auth.uid() or public.is_admin())
with check (student_id = auth.uid() or public.is_admin());

drop policy if exists "course_evaluations_admin_full_access" on public.course_evaluations;
create policy "course_evaluations_admin_full_access"
on public.course_evaluations for all to authenticated
using (public.is_admin()) with check (public.is_admin());

create index if not exists course_evaluations_student_idx on public.course_evaluations(student_id);
create index if not exists course_evaluations_course_idx on public.course_evaluations(course_id);



-- =========================================================
-- STUDENT PROGRESS, NOTIFICATIONS & PAYMENT PROOF STORAGE
-- =========================================================
create table if not exists public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  section_id text not null,
  completed boolean not null default true,
  completed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id,course_id,section_id)
);
alter table public.learning_progress enable row level security;
drop policy if exists "learning_progress_student" on public.learning_progress;
create policy "learning_progress_student" on public.learning_progress for all to authenticated using(student_id=auth.uid() or public.is_admin()) with check(student_id=auth.uid() or public.is_admin());

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid,
  title text not null,
  message text not null,
  event_type text not null default 'general',
  related_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.notifications enable row level security;
drop policy if exists "notifications_admin_read" on public.notifications;
create policy "notifications_admin_read" on public.notifications for select to authenticated using(public.is_admin() or recipient_id=auth.uid());
drop policy if exists "notifications_admin_update" on public.notifications;
create policy "notifications_admin_update" on public.notifications for update to authenticated using(public.is_admin() or recipient_id=auth.uid()) with check(public.is_admin() or recipient_id=auth.uid());

create or replace function public.notify_admin_event() returns trigger language plpgsql security definer set search_path=public as $$
declare
  sid uuid; cname text; nm text; ev text; msg text; rid uuid;
begin
  sid := coalesce(new.student_id, old.student_id); rid := coalesce(new.id, old.id);
  select full_name into nm from profiles where id=sid;
  if tg_table_name='payments' then ev:='payment'; msg:=coalesce(nm,'Student')||' submitted or updated a payment for '||coalesce(new.course_name,'a course')||'.';
  elsif tg_table_name='assessment_attempts' then ev:='quiz'; msg:=coalesce(nm,'Student')||' completed an assessment.';
  elsif tg_table_name='course_evaluations' then ev:='evaluation'; msg:=coalesce(nm,'Student')||' submitted a course evaluation.';
  elsif tg_table_name='learning_progress' then ev:='progress'; msg:=coalesce(nm,'Student')||' updated learning progress.';
  elsif tg_table_name='certificates' then ev:='certificate'; msg:=coalesce(nm,'Student')||' received a certificate for '||coalesce(new.course_name,'a course')||'.';
  else ev:=tg_table_name; msg:=coalesce(nm,'Student')||' generated a new academy activity.'; end if;
  insert into notifications(recipient_id,title,message,event_type,related_id) select id, initcap(ev)||' notification', msg, ev, rid from profiles where lower(coalesce(role,'')) in ('admin','administrator');
  return coalesce(new,old);
end;$$;

drop trigger if exists trg_notify_payment on public.payments; create trigger trg_notify_payment after insert or update on public.payments for each row execute function public.notify_admin_event();
drop trigger if exists trg_notify_attempt on public.assessment_attempts; create trigger trg_notify_attempt after insert on public.assessment_attempts for each row execute function public.notify_admin_event();
drop trigger if exists trg_notify_evaluation on public.course_evaluations; create trigger trg_notify_evaluation after insert on public.course_evaluations for each row execute function public.notify_admin_event();
drop trigger if exists trg_notify_progress on public.learning_progress; create trigger trg_notify_progress after insert or update on public.learning_progress for each row execute function public.notify_admin_event();
drop trigger if exists trg_notify_certificate on public.certificates; create trigger trg_notify_certificate after insert on public.certificates for each row execute function public.notify_admin_event();

insert into storage.buckets(id,name,public) values('payment-proofs','payment-proofs',false) on conflict(id) do update set public=false;
drop policy if exists "payment_proof_student_insert" on storage.objects;
create policy "payment_proof_student_insert" on storage.objects for insert to authenticated with check(bucket_id='payment-proofs' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "payment_proof_student_read" on storage.objects;
create policy "payment_proof_student_read" on storage.objects for select to authenticated using(bucket_id='payment-proofs' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
drop policy if exists "payment_proof_admin_delete" on storage.objects;
create policy "payment_proof_admin_delete" on storage.objects for delete to authenticated using(bucket_id='payment-proofs' and public.is_admin());

-- Ensure the public course order exactly follows the approved catalogue.
update courses set sort_order=case lower(title)
 when 'occupational safety and health' then 1
 when 'hazard identification and risk assessment' then 2
 when 'hazard identification and risk assessment (hira)' then 2
 when 'fire safety awareness' then 3
 when 'fire safety management' then 4
 when 'incident reporting and accident investigation' then 5
 when 'environmental management and sustainability' then 6
 when 'esg and corporate sustainability' then 7
 when 'environmental and social safeguards' then 8
 when 'waste management' then 9
 when 'climate change and climate action' then 10
 when 'carbon management and carbon markets' then 11
 when 'project management fundamentals' then 12
 when 'quality management fundamentals' then 13
 when 'leadership and professional skills' then 14
 when 'working at height awareness' then 15
 when 'manual handling and ergonomic safety' then 16
 when 'electrical safety awareness' then 17
 else sort_order end;

-- Notify administrators when a new student profile is created.
drop trigger if exists trg_notify_new_student on public.profiles;
create or replace function public.notify_new_student() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if lower(coalesce(new.role,''))='student' then
   insert into notifications(recipient_id,title,message,event_type,related_id)
   select id,'New student registration',coalesce(new.full_name,'A new student')||' has registered for the Academy.', 'registration', new.id
   from profiles where lower(coalesce(role,'')) in ('admin','administrator');
 end if; return new; end;$$;
create trigger trg_notify_new_student after insert on public.profiles for each row execute function public.notify_new_student();


-- Notify admins when enrolment access changes and when module quizzes are recorded.
drop trigger if exists trg_notify_enrollment on public.enrollments;
create trigger trg_notify_enrollment after update on public.enrollments for each row when (old.status is distinct from new.status) execute function public.notify_admin_event();
do $$ begin
 if to_regclass('public.module_quiz_attempts') is not null then
   execute 'drop trigger if exists trg_notify_module_quiz on public.module_quiz_attempts';
   execute 'create trigger trg_notify_module_quiz after insert on public.module_quiz_attempts for each row execute function public.notify_admin_event()';
 end if;
end $$;


-- Enforce Academy assessment thresholds.
update public.assessments set pass_mark = 60 where assessment_type in ('quiz','final');

-- Secure administrator action: delete a student account and its application data.
create or replace function public.admin_delete_student(p_student_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required';
  end if;
  delete from public.course_evaluations where student_id = p_student_id;
  delete from public.learning_progress where student_id = p_student_id;
  delete from public.assessment_attempts where student_id = p_student_id;
  delete from public.payments where student_id = p_student_id;
  delete from public.enrollments where student_id = p_student_id;
  delete from public.certificates where student_id = p_student_id;
  delete from public.notifications where recipient_id = p_student_id;
  delete from public.profiles where id = p_student_id and lower(coalesce(role,'')) = 'student';
  delete from auth.users where id = p_student_id;
  return found;
end;
$$;
grant execute on function public.admin_delete_student(uuid) to authenticated;

-- Module document storage.
insert into storage.buckets(id,name,public) values('module-documents','module-documents',true) on conflict(id) do update set public=true;
drop policy if exists "module_documents_admin_insert" on storage.objects;
create policy "module_documents_admin_insert" on storage.objects for insert to authenticated with check(bucket_id='module-documents' and public.is_admin());
drop policy if exists "module_documents_admin_update" on storage.objects;
create policy "module_documents_admin_update" on storage.objects for update to authenticated using(bucket_id='module-documents' and public.is_admin()) with check(bucket_id='module-documents' and public.is_admin());
drop policy if exists "module_documents_public_read" on storage.objects;
create policy "module_documents_public_read" on storage.objects for select using(bucket_id='module-documents');
