-- ============================================================
--  우리반 알리미 · 새 Supabase 프로젝트 초기 설정 (한 번만 실행)
--  Supabase 대시보드 → SQL Editor → New query → 이 파일 전체 붙여넣기 → Run
-- ============================================================
create extension if not exists pgcrypto with schema extensions;

create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create policy "admins read own" on public.admins for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.is_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from anon, public;
grant execute on function public.is_admin() to authenticated;

create table public.tasks (
  id bigint generated always as identity primary key,
  school_code text not null, grade int not null, class_no int not null,
  subject text not null, title text not null, note text not null default '',
  due date not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index tasks_class_idx on public.tasks (school_code, grade, class_no, due);

create table public.exam_ranges (
  id bigint generated always as identity primary key,
  school_code text not null, grade int not null,
  exam_start date not null, exam_name text not null, subject text not null,
  range_text text not null default '',
  updated_at timestamptz not null default now(),
  unique (school_code, grade, exam_start, exam_name, subject)
);

alter table public.tasks enable row level security;
alter table public.exam_ranges enable row level security;
create policy "tasks read all" on public.tasks for select to anon, authenticated using (true);
create policy "tasks admin insert" on public.tasks for insert to authenticated with check ((select public.is_admin()));
create policy "tasks admin update" on public.tasks for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "tasks admin delete" on public.tasks for delete to authenticated using ((select public.is_admin()));
create policy "ranges read all" on public.exam_ranges for select to anon, authenticated using (true);
create policy "ranges admin insert" on public.exam_ranges for insert to authenticated with check ((select public.is_admin()));
create policy "ranges admin update" on public.exam_ranges for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "ranges admin delete" on public.exam_ranges for delete to authenticated using ((select public.is_admin()));
grant select on public.tasks, public.exam_ranges to anon;
grant select, insert, update, delete on public.tasks, public.exam_ranges to authenticated;
grant select on public.admins to authenticated;

-- ============================================================
--  관리자 등록 (선생님 계정 만든 뒤 실행)
--  1) Authentication → Users → Add user → Create new user 로 계정을 만든다
--  2) 아래 줄의 이메일을 그 계정으로 바꾸고, 이 줄만 선택해서 Run
-- ============================================================
-- insert into public.admins (user_id, email) select id, email from auth.users where email = '선생님이메일@example.com';
