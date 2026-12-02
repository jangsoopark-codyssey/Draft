alter table public.notes
    add column visibility text not null default 'private',
    add constraint notes_visibility_check check (visibility in ('private', 'public'));

create index notes_public_idx on public.notes (id)
    where visibility = 'public' and not deleted;

create policy notes_select_public on public.notes
    for select to authenticated using (visibility = 'public' and not deleted);

create table public.note_reactions (
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    note_id uuid not null references public.notes (id) on delete cascade,
    kind text not null check (kind in ('like', 'save')),
    primary key (user_id, note_id, kind)
);

create index note_reactions_note_id_idx on public.note_reactions (note_id);

alter table public.note_reactions enable row level security;
revoke all on table public.note_reactions from public, anon, authenticated;
grant select, insert, delete on table public.note_reactions to authenticated;

create policy note_reactions_select_own on public.note_reactions
    for select to authenticated using ((select auth.uid()) = user_id);

create policy note_reactions_insert_own on public.note_reactions
    for insert to authenticated with check (
        (select auth.uid()) = user_id
        and exists (
            select 1 from public.notes
            where notes.id = note_reactions.note_id
                and notes.visibility = 'public' and not notes.deleted
        )
    );

create policy note_reactions_delete_own on public.note_reactions
    for delete to authenticated using ((select auth.uid()) = user_id);
