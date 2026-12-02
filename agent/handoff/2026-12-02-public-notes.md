# 2026-12-02 Public Notes

## Starting Point

- Draft on `phase3/release`, base `4001810`. Public deployment at https://draft-six-sigma.vercel.app/.
- Add Private and Public visibility, read-only Explore, Like and Save, and profile lists for liked, saved, and authored notes.

## Behavior and access

- The default visibility is Private, including all preexisting notes. Public notes are readable by any signed-in Draft account. Their authors retain exclusive edit and delete access. Trashed notes are excluded from public reads.
- Create and Edit expose visibility. Explore displays public notes with sanitized read-only details. Like and Save toggle separately, and Profile groups the signed-in account's reactions and authored notes. Authored excludes Trash.
- Reactions can be added to active public notes. Their records are private to the reacting account. Existing reactions become invisible in Profile when a note becomes private or enters Trash, and return if it becomes public and active again. Permanent deletion cascades to reactions.
- Explore and Profile refresh their public lists when opened or when the window regains focus, hiding cached previews while refreshing. Public detail checks access on entry and focus. The personal note queue does not wait for the public feed.

## Verification

- Both migrations passed local PostgreSQL checks for the private default, public read, owner-only editing, rejection of reactions to hidden notes, duplicate reaction safety, reaction privacy, and deletion cascade.
- Supabase migration `20261202073240` was applied to project `erjrspncljmeowqooyma`. The remote migration list records the same version. Both tables have RLS enabled. An aggregate remote query confirmed all preexisting notes remained private.
- The existing local repository suite passed 7 tests. Vite built the production assets and reported a 522 kB minified chunk warning. Chrome passed all 30 tests on Vite dev and all 30 on production preview. Browser regression fixtures cover visibility, read-only details, visibility changes, and per-account reactions and Profile tabs.

## Remaining Work

1. After deployment, verify the production commit and exercise the sharing flow with two actual accounts. Publish a disposable note as A. Open it in Explore as B, Like and Save, and confirm both Profile lists. Switch it back to Private as A and confirm it disappears for B after refresh. Clean up the disposable note.
2. See the [Phase 3 handoff](2026-12-02-phase3-supabase-notes.md) for earlier release evidence and any remaining B1-2 checks.
