# 2026-12-02 Phase 3 Supabase Notes

## Starting Point

- Repository `jangsoopark-codyssey/Draft`, branch `phase3/release`, base `0302a42052146dbe86399d93e9163b5348cf98d2`.
- Followed the previous [Login and Profile handoff](2026-12-02-phase3-login-profile.md) and [Phase 3 release guide](../guides/phase3-release.md).
- The checkout was already on the requested branch with a clean tree. GitHub reported the same base on `phase3/release` and `a06c9564f4c81b0d1e7f9f96b6a7c9a863070efa` on `phase2/react`.

## Changes

- `supabase/migrations/20261201162948_20261202000000_create_notes.sql` creates the notes table, owner foreign key, update timestamp trigger, and row-level access policies. Signed-in users can read and modify their own rows, and permanent deletion requires Trash status.
- `js/App.jsx`, `js/hooks/AuthProvider.jsx`, and the Login and Profile pages handle email and password sign-in, protected hash routes, session restoration, and sign-out. A protected route returns to its original internal location after sign-in.
- `js/lib/supabaseNoteRepository.js` maps remote note fields and binds requests to the authenticated session. `js/hooks/NotesProvider.jsx` serializes operations and its state is scoped to the session. The app leaves `draft.notes` untouched. README documents one-note-at-a-time import through the UI.
- `.env.example`, `vite.config.js`, and `vercel.json` define the public client configuration and static deployment. Preview and Production setup is in [README](../../README.md#supabase-and-vercel-deployment).
- `tests/hash-routes.test.cjs` and `tests/supabase-fixture.cjs` exercise the production client against isolated browser-intercepted Auth and Data API requests.

## B1-2 implementation map

| Area | Evidence |
| --- | --- |
| Five page routes | Login, Profile, Notes, Pinned, and Trash. Notes also has New, Detail, and Edit. Pinned has Detail and Edit. Trash has a read-only Detail route. Unknown paths show Not Found. |
| Reusable components | `SectionLink`, `NoteSearch`, `NoteList`, `NoteListItem`, `NotesStatus`, `EmptyMessage`, `SectionBackLink`, `NoteForm`, `NoteActions`, and `RichTextEditor`. See README for prop mappings. |
| Custom hooks | `useNotes` exposes shared note reads and writes. `useNoteSubmission` tracks asynchronous submission, suppresses duplicate clicks, and shows failure feedback. |
| Event-to-render flows | Typing updates search state and filters the list. Submitting changes pending state and disables form submission. Restoring replaces the shared note and removes it from the Trash list. |

## Environment and Verification

- Node v27.0.0-alpha.0.0.0, npm 12.1.0, Playwright 1.65.1, Google Chrome 158.0.8127.38, and PGlite 0.6.1.
- The independent executor ran `npm ci --offline --cache /tmp/draft-phase3-npm-cache`, `node --test tests/note-repository.test.js` (7 passed), and the Vite production build. Vite reported a 514 kB minified bundle size warning.
- The independent Chrome suite ran `node --test --test-reporter=tap tests/hash-routes.test.cjs` using `DRAFT_BROWSER_CHANNEL=chrome` and the fixture configuration in README. The Vite development server on port 5273 and production preview on port 4273 each passed all 27 cases with exit code 0.
- Independent review found and resolved build-time key exposure, refreshed token handling, sign-out routing, and create retries. A synthetic private key is rejected before Vite bundles the app, and the diagnostics omit the key.
- Applied the exact migration to local PGlite PostgreSQL with an isolated Supabase Auth schema fixture. Verified anonymous CRUD rejection, owner-scoped list/update/delete, rejected owner assignment on insert and update, blank-title rejection, same-owner idempotent create, cross-owner upsert rejection, and the Trash requirement for permanent deletion.
- Environment variables are `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Git ignore checks cover `.env.local`, `.env.production.local`, and `.vercel/project.json`.
- The GitHub Pages workflow matches `origin/phase2/react`, which is the only branch allowed to run the deployment job. The deployed GitHub Pages root returned HTTP 200.
- Implementation and local browser tests were verified at `cc5e5c3e1254ae49df07980a1fce85db73344b7f`. The follow-up aligns the migration filename with the remote history and preserves the SQL bytes.
- The project owner reported that Supabase project `erjrspncljmeowqooyma` applied the SQL as version `20261201162948` with name `20261202000000_create_notes`, and confirmed `public.notes`, RLS, and all four owner policies.

- A fresh Chrome session reached https://draft-six-sigma.vercel.app/ with HTTP 200. Notes, direct detail entry, and Profile redirect signed-out visitors to Login. Login survives refresh. The configured Supabase Auth endpoint returned HTTP 400 with `invalid_credentials` for a nonexistent test email, and the app displayed an error. The project owner also reported successful sign-in, opening Profile, and signing out through Profile on the public deployment. The project owner also confirmed that a note created by one test account was absent from the second account’s note list.

## Remaining Work and Resume Steps

1. Compare remote and local migration history using `supabase migration list` in an authorized CLI session. Enable email authentication and create two confirmed disposable test accounts in Authentication → Users if pending.
2. Confirm the source SHA and Production environment in the Vercel dashboard. The public domain is verified and recorded in README.
3. In a fresh browser, verify the Profile email, authenticated detail refresh, back navigation, and restored session. Exercise create, list, ID-based detail, edit and refresh, Trash, restore, and permanent deletion. Confirm the same note from a second browser session of the same account.
4. With the second account, open the first account’s note link directly to complete the UI isolation check, then verify the authenticated Data API policies. Test that the second account cannot select, update, or delete the first account's test note or insert a row with the first account as owner. Clean up disposable test notes after verification.
5. Exercise failure and retry against the actual deployment and verify mobile touch selection, editing, and real clipboard behavior where local automation used a clipboard fixture.
