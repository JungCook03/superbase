-- Chạy toàn bộ file này trong Supabase Dashboard > SQL Editor (chạy lại nhiều lần vẫn được).

create table if not exists public.students (
  id         bigint generated always as identity primary key,
  name       text not null check (char_length(trim(name)) between 1 and 100),
  subject    text not null check (char_length(trim(subject)) between 1 and 100),
  score      numeric(4,2) not null check (score between 0 and 10),
  -- Chủ sở hữu bản ghi: tự lấy từ JWT của người đang đăng nhập
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists students_user_id_idx on public.students (user_id);

-- 1) GRANT: cho phép role nào được gọi bảng qua Data API.
--    Khách chưa đăng nhập (anon) không có quyền gì.
--    Người đã đăng nhập (authenticated) chỉ được ghi các cột dữ liệu name, subject, score;
--    id, user_id, created_at do database tự điền và không sửa được từ web.
revoke all on public.students from anon, authenticated;
grant select, delete on public.students to authenticated;
grant insert (name, subject, score) on public.students to authenticated;
grant update (name, subject, score) on public.students to authenticated;

-- 2) Row Level Security: quy định role đó được đụng tới dòng nào.
alter table public.students enable row level security;

drop policy if exists "students_select_own" on public.students;
create policy "students_select_own" on public.students
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "students_insert_own" on public.students;
create policy "students_insert_own" on public.students
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "students_update_own" on public.students;
create policy "students_update_own" on public.students
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "students_delete_own" on public.students;
create policy "students_delete_own" on public.students
  for delete to authenticated
  using ((select auth.uid()) = user_id);
