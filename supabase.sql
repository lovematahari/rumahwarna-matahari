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

-- Tertutup untuk semua sampai aturannya dibuat di bagian paling bawah.
alter table public.works enable row level security;
revoke all on public.works from anon;
grant select, insert, update, delete on public.works to authenticated;

-- Tempat file gambar: privat, maksimal 15 MB per file, folder per pengguna.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('karya', 'karya', false, 15728640, array['image/png', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------- Persetujuan akun ----------
-- Pendaftar baru berstatus 'menunggu' sampai admin menyetujui. Akun yang sudah ada sebelum bagian ini dipasang langsung 'aktif'.
do $$ begin
  if to_regclass('public.members') is null then
    create table public.members (
      user_id uuid primary key references auth.users(id) on delete cascade,
      status text not null default 'menunggu' check (status in ('menunggu', 'aktif', 'blokir')),
      admin boolean not null default false,
      created timestamptz not null default now()
    );
    insert into public.members (user_id, status, created) select id, 'aktif', coalesce(created_at, now()) from auth.users;
  end if;
end $$;

-- Fungsi izin ada di schema sendiri yang tidak terbuka lewat API.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.aktif() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = auth.uid() and status = 'aktif') $$;
create or replace function private.admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.members where user_id = auth.uid() and status = 'aktif' and admin) $$;
revoke all on function private.aktif(), private.admin() from public, anon;
grant execute on function private.aktif(), private.admin() to authenticated;

create or replace function private.daftar() returns trigger language plpgsql security definer set search_path = '' as
$$ begin insert into public.members (user_id) values (new.id) on conflict do nothing; return new; end $$;
revoke all on function private.daftar() from public, anon, authenticated;
drop trigger if exists rw_daftar on auth.users;
create trigger rw_daftar after insert on auth.users for each row execute function private.daftar();

-- Pengguna hanya bisa membaca statusnya sendiri. Tidak ada yang bisa mengubahnya langsung, hanya lewat admin_set di bawah.
alter table public.members enable row level security;
revoke all on public.members from anon, authenticated;
grant select on public.members to authenticated;
drop policy if exists "lihat status" on public.members;
create policy "lihat status" on public.members for select to authenticated
  using (user_id = (select auth.uid()) or (select private.admin()));

create or replace function public.admin_users()
returns table (id uuid, name text, email text, status text, admin boolean, created timestamptz, seen timestamptz, works bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.admin() then raise exception 'khusus admin' using errcode = '42501'; end if;
  return query select u.id, left(coalesce(nullif(u.raw_user_meta_data->>'name', ''), split_part(u.email, '@', 1)), 60), u.email::text,
      coalesce(m.status, 'menunggu'), coalesce(m.admin, false), u.created_at, u.last_sign_in_at, (select count(*) from public.works w where w.user_id = u.id)
    from auth.users u left join public.members m on m.user_id = u.id order by u.created_at desc;
end $$;

create or replace function public.admin_set(target uuid, new_status text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.admin() then raise exception 'khusus admin' using errcode = '42501'; end if;
  if exists (select 1 from public.members where user_id = target and admin) then raise exception 'akun admin tidak bisa diubah dari sini' using errcode = '42501'; end if;
  insert into public.members (user_id, status) values (target, new_status) on conflict (user_id) do update set status = excluded.status;
end $$;
revoke all on function public.admin_users(), public.admin_set(uuid, text) from public, anon;
grant execute on function public.admin_users(), public.admin_set(uuid, text) to authenticated;

-- Karya dan filenya: hanya milik sendiri, dan hanya untuk akun yang sudah aktif.
drop policy if exists "karya sendiri" on public.works;
create policy "karya sendiri" on public.works for all to authenticated
  using (user_id = (select auth.uid()) and (select private.aktif()))
  with check (user_id = (select auth.uid()) and (select private.aktif()));
drop policy if exists "file karya sendiri" on storage.objects;
create policy "file karya sendiri" on storage.objects for all to authenticated
  using (bucket_id = 'karya' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.aktif()))
  with check (bucket_id = 'karya' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.aktif()));
