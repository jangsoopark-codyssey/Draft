create table public.notes (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    title text not null check (title ~ '[^[:space:]]'),
    content text not null default '',
    pinned boolean not null default false,
    deleted boolean not null default false,
    mode text check (mode in ('plain', 'rich')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index notes_owner_id_idx on public.notes (owner_id, id);

create function public.set_note_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

create trigger notes_set_updated_at
before update on public.notes
for each row execute function public.set_note_updated_at();

alter table public.notes enable row level security;

revoke all on table public.notes from public, anon, authenticated;
grant select, insert, update, delete on table public.notes to authenticated;

create policy notes_select_owner on public.notes
    for select to authenticated using ((select auth.uid()) = owner_id);

create policy notes_insert_owner on public.notes
    for insert to authenticated with check ((select auth.uid()) = owner_id);

create policy notes_update_owner on public.notes
    for update to authenticated
    using ((select auth.uid()) = owner_id)
    with check ((select auth.uid()) = owner_id);

create policy notes_delete_owner on public.notes
    for delete to authenticated using ((select auth.uid()) = owner_id and deleted);
