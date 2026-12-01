# Draft React Migration

## Baseline and Scope

- Phase 2 starts from Phase 1 release `v1.0.0` at commit `5737565`. Use `git show v1.0.0:README.md` and inspect `js/router.js`, `js/main.js`, and `js/repositories/note-repository.js` at the same tag. To run the baseline separately, use `git worktree add --detach ../Draft-phase1 v1.0.0`.
- Keep the root `index.html`, React source in `js/`, and styles in `css/`. Use the Phase 1 tag to inspect or run the Vanilla implementation.
- Phase 2 builds a React 18 or later SPA backed by local storage. Phase 3 adds remote CRUD through Supabase and deployment through Vercel. Collaborative editing and sharing belong to a separate product direction.
- Consider Vite, JavaScript, and React Router for the initial setup. Record the chosen tools and run commands in the README and handoff.

## B1-2.SPA Requirements

| Requirement | Phase 2 plan |
| --- | --- |
| At least five page routes | Preserve the six existing list and detail routes for Notes, Pinned, and Trash. Add explicit create and edit routes, a shared layout, navigation links, and a Not Found page. |
| Project and component structure | Separate route screens, reusable UI, and hooks or utilities into `pages/`, `components/`, and `hooks/` or `lib/`. Use at least eight reusable components whose props affect rendering or behavior. Share loading, error, and empty-state components across screens. |
| State and data flow | Use controlled form inputs. Define where initial form values, list and detail data, loading, and errors are held. Extract at least one read or write flow into a custom hook. Handle stale responses that arrive after the user changes routes or selections. |
| CRUD and forms | Verify listing, detail lookup, creation, editing, and deletion against local storage. Validate required fields, show errors and pending submissions, prevent duplicate submissions, and navigate or refresh after success. Define when each screen saves so explicit submission and existing autosave work together. |
| React events and rendering | Verify that search input updates the list, submitting a form shows pending UI and disables the submit button, and restoring a note updates the Trash list and detail view. Explain component boundaries, props and state, effect dependencies, and asynchronous UI behavior in the README. |
| Remote CRUD and deployment | In Phase 3, verify Supabase CRUD against the Vercel deployment. Add the deployed URL and GitHub source URL to the submission. Keep local environment files out of Git and configure the required deployment variables in Vercel. Document local commands and the technology stack in the README. |

Global state, memoization, and authentication are optional bonus tasks.

## Preserve Phase 1 Behavior

- Preserve `#/notes`, `#/pinned`, `#/trash`, and their `/:id` routes. Check default entry, browser back navigation, and mobile list-to-editor navigation.
- On the same origin, read existing `draft.notes` records with their IDs, titles, bodies, pinned and deleted flags, and timestamps. Cover legacy plain text and stored HTML. Surface a read failure so a subsequent write cannot overwrite unread data with an empty collection.
- Preserve search, autosave, pinning, Trash and restore, permanent deletion, rich-text editing, and plain-text copy and paste.
- Keep storage access outside UI components. Give data hooks an asynchronous interface so Phase 3 can swap the storage implementation while retaining the screens and forms.

## Implementation Order

1. Run Phase 1 and record representative workflows. Set up the React entry point, shared layout, and routes.
2. Connect note storage and read hooks. Migrate the list, detail, search, pinning, and Trash navigation.
3. Migrate create and edit forms, the editor, autosave, Trash actions, and restore.
4. Run regression checks with Phase 1 data. Verify setup and build commands from a clean checkout.
