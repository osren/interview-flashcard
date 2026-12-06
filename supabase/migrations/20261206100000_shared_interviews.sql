-- Shared interviews (面经公开分享)
-- 个人面经快照仍保存在 interview_sync（仅本人可读写）；这里只存用户主动发布的公开副本：
-- 发布时复制内容，作者后续在自己的笔记里继续编辑不会影响已公开版本。
-- 匿名访客只读 status = 'published' 的行；作者可读自己全部行（含已撤回），并只能改自己的行。

create table if not exists public.shared_interviews (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null default '',
  company_name text not null default '',
  department_name text not null default '',
  session_name text not null default '',
  interview_date text not null default '',
  content_markdown text not null default '',
  questions jsonb not null default '[]'::jsonb,
  -- 列表页只读这两列，避免为了摘要去拉全文
  excerpt text not null default '',
  question_count integer not null default 0,
  status text not null default 'published' check (status in ('draft', 'published', 'withdrawn')),
  -- 来源仅用于「同一场个人面经只维护一条分享」的定位，不对外展示
  source_company_id text,
  source_department_id text,
  source_session_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  withdrawn_at timestamptz
);

create index if not exists shared_interviews_published_idx
  on public.shared_interviews (status, published_at desc);

create index if not exists shared_interviews_owner_idx
  on public.shared_interviews (owner_id, updated_at desc);

create index if not exists shared_interviews_source_idx
  on public.shared_interviews (owner_id, source_session_id);

alter table public.shared_interviews enable row level security;

-- 匿名与登录用户都只能读已发布内容
drop policy if exists "Anyone can read published shared interviews" on public.shared_interviews;
create policy "Anyone can read published shared interviews"
  on public.shared_interviews for select to anon, authenticated
  using (status = 'published');

-- 作者可读自己全部行（含草稿与已撤回），用于分享弹窗回显状态
drop policy if exists "Owners can read own shared interviews" on public.shared_interviews;
create policy "Owners can read own shared interviews"
  on public.shared_interviews for select to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Owners can create own shared interviews" on public.shared_interviews;
create policy "Owners can create own shared interviews"
  on public.shared_interviews for insert to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can update own shared interviews" on public.shared_interviews;
create policy "Owners can update own shared interviews"
  on public.shared_interviews for update to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete own shared interviews" on public.shared_interviews;
create policy "Owners can delete own shared interviews"
  on public.shared_interviews for delete to authenticated
  using (auth.uid() = owner_id);

grant select on public.shared_interviews to anon;
grant select, insert, update, delete on public.shared_interviews to authenticated;