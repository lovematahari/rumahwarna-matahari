-- rumahwarna-matahari: tempel semua teks ini di Supabase > SQL Editor, lalu klik Run. Aman dijalankan ulang.

create table if not exists public.works (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  w int not null check (w between 1 and 4096),
  h int not null check (h between 1 and 4096),
  gap int not null default 0 check (gap between 0 and 12),
  ver uuid not null,
  updated timestamptz not null default now()
);
create index if not exists works_user on public.works (user_id, updated desc);

-- Tiap orang hanya bisa melihat dan mengubah karyanya sendiri.
alter table public.works enable row level security;
revoke all on public.works from anon;
grant select, insert, update, delete on public.works to authenticated;
drop policy if exists "karya sendiri" on public.works;
create policy "karya sendiri" on public.works for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Tempat file gambar: privat, maksimal 15 MB per file, folder per pengguna.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('karya', 'karya', false, 15728640, array['image/png', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "file karya sendiri" on storage.objects;
create policy "file karya sendiri" on storage.objects for all to authenticated
  using (bucket_id = 'karya' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'karya' and (storage.foldername(name))[1] = (select auth.uid())::text);
