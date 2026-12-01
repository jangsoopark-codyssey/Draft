# 2026-12-01 React Note Workflows

## Starting Point

- Repository `jangsoopark-codyssey/Draft`, branch `phase2/react`, base `f4ebd79`.
- Complete the remaining Phase 2 scope after the React routing shell. Preserve the tagged `v1.0.0` note format, list and detail routes, editor, and browser storage workflows.

## Changes

- `src/lib/noteRepository.js` validates Phase 1 records and performs asynchronous local CRUD through `src/hooks/NotesProvider.jsx`. Invalid storage surfaces an error and its original bytes are preserved. Same-origin tabs receive updates through storage events. The browser adapter uses Web Locks to serialize cross-tab writes where available.
- `src/pages/` and `src/components/` provide searchable section lists, detail autosave, explicit create and edit forms, pinning, Trash, restore, permanent deletion, shared status messages, and mobile list-to-editor navigation.
- The detail editor persists changed fields only, retries failed fields on subsequent saves, and refreshes clean fields from storage updates. The explicit edit form submits when the user chooses Save Changes. Desktop search filters beside the open editor.
- `src/components/RichTextEditor.jsx`, `src/lib/richText.js`, and `src/lib/richTextCommands.js` connect formatting and selection state to the React form, sanitize stored HTML and links, and preserve plain-text clipboard behavior.
- `README.md` documents local setup, note workflows, component props and state, storage compatibility, and verification. The existing Phase 1 source remains available as the migration reference.

## Environment and Verification

- Node.js 22.22.2, npm 10.9.7, Vite 8.4.0, Playwright 1.65.1, and Chrome on macOS arm64. No app environment variables are required.
- In a fresh temporary source copy, `npm ci --offline` passed with the populated cache, `npm run build` passed, and `node --test tests/note-repository.test.js` passed all seven tests.
- The independent executor started Vite development at `http://127.0.0.1:5181/` and production preview at `http://127.0.0.1:4181/`. With `DRAFT_URL` set to each origin and `DRAFT_BROWSER_CHANNEL=chrome`, `node --test tests/hash-routes.test.cjs` passed all 24 cases on each server. Tests used isolated contexts with synthetic Phase 1 records. Coverage included direct entry and refresh, mobile touch emulation, note mutations, selection formatting, clipboard, failed writes and retry, pending submission, cross-tab edits, and legacy section redirects. A separate preview smoke check verified exact clipboard whitespace for a legacy plain-text note.
- Initial browser failures exposed competing navigation after unpinning and Clear formatting around links in lists. Both were fixed and the final integrated suites passed without skips. The A → B → A retry test verifies that a failed write leaves the newest edit available to save.
- Storage and editor implementation, test authoring, browser execution, and review were assigned independently. Review found a potential lost update between tabs and a missing focus indicator on the editor body. The lead added per-field dirty tracking, synchronization for clean fields, and a visible focus indicator.

## Remaining Work and Resume Steps

1. Run `npm ci` and `npm run dev` using the README. Follow the same-origin instructions when opening Phase 1 data with the React app.
2. Phase 3 starts with an async Supabase repository and CRUD verification against a Vercel deployment. Use the interfaces in `src/hooks/NotesProvider.jsx` and `src/lib/noteRepository.js`.
