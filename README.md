# Draft

Draft is a lightweight, browser-based personal note application. Phase 3 uses React 19, React Router, Vite, Supabase Auth and Postgres, and Vercel.

It was created for a simple workflow: quickly write notes in the browser, keep lightweight rich-text formatting when needed, and remove formatting when copying or pasting text between web pages, documents, and other tools.

## Live Demo

- Phase 3 on Vercel: https://draft-six-sigma.vercel.app/#/notes
- Phase 2 on GitHub Pages: https://jangsoopark-codyssey.github.io/Draft/#/notes
- Repository: https://github.com/jangsoopark-codyssey/Draft

## Phase 1

Phase 1 implements Draft as a dependency-free Vanilla JavaScript single-page application.

### Note management

- Create and edit notes
- Autosave to `localStorage`
- Search notes by title and content
- Pin and unpin notes
- Move notes to Trash
- Restore notes from Trash
- Permanently delete notes

### Rich text editor

- Bold and italic
- Heading 1, Heading 2, and Heading 3
- Bulleted and numbered lists
- Links
- Clear formatting
- Toolbar state synchronized with the current selection
- Multi-block formatting

### Plain-text workflow

- Copy a rich-text note as plain text without changing the stored note
- Paste external content as plain text to discard source formatting
- Legacy plain-text notes are converted for the rich-text editor when opened

### Navigation and UI

- Hash-based SPA routing
- Routes for All Notes, Pinned, and Trash
- Direct routes to individual notes
- Desktop three-pane layout
- Responsive mobile note list and editor views
- Mobile editor back navigation and wrapped formatting toolbar

## Routes

```text
#/login
#/profile
#/explore
#/explore/:id
#/notes
#/notes/new
#/notes/:id
#/notes/:id/edit
#/pinned
#/pinned/:id
#/pinned/:id/edit
#/trash
#/trash/:id
```

## Using Draft

**New Note** opens a form. Enter a title and choose **Create Note** to save and open the note. The regular detail screen autosaves as you type. **Edit** opens a form that saves when you choose **Save Changes**. Leaving that form discards changes you have yet to submit. Trash details are read-only and provide actions to restore or permanently delete the note.

The shared layout links to Notes, Pinned, Trash, and Profile. Sign in with a provisioned email and password. A protected link returns to the requested page after sign-in. Profile shows your signed-in email and has a sign-out button. Existing list and detail links support direct entry and refresh. Search filters titles and note text as you type. On desktop the editor stays open while the list is filtered. On mobile, use the editor’s back link to return to the list. Unknown routes show a Not Found page.

### Visibility, Like, and Save

New notes and notes that predate visibility settings default to **Private**. In **New Note** or **Edit**, choose **Public** to share the note with every signed-in Draft account. Signed-in readers can find it in **Explore**, open its read-only detail page, and toggle **Like** or **Save**. Authors can switch a note back to Private in Edit. A private or trashed note disappears from Explore and from readers' profile lists on their next load.

**Profile** includes **Liked**, **Saved**, and **Authored**. Likes and saves belong to the account that made them. Authored shows the current account's active notes, including private notes.

### Project structure

- `index.html` loads the React entry point at `js/main.jsx`.
- `js/` contains the React app. Routes live in `pages/`, reusable UI in `components/`, and data and editor logic in `hooks/` and `lib/`.
- `css/` holds the styles for the React app.
- The Phase 1 Vanilla implementation is available at the `v1.0.0` tag.

### Components and data flow

| Component | Props and behavior |
| --- | --- |
| `SectionLink` | Section path and title determine navigation and active state |
| `NoteSearch` | Query and change handler drive the controlled search field |
| `NoteList` and `NoteListItem` | Filtered entries, section, and selected ID determine links, previews, and selection |
| `NotesStatus` and `EmptyMessage` | Loading, retry, and empty states are shared across screens |
| `SectionBackLink` | Section selects the return destination |
| `NoteForm` | Title, body, handlers, errors, and pending state are supplied by the route |
| `NoteActions` | Note state and callbacks determine available pin, Trash, and copy actions |
| `RichTextEditor` | HTML value and change handler connect the editable body to its form, and read-only mode hides the toolbar |

The authenticated session controls the lifetime of `NotesProvider`. The `useNotes` hook exposes its asynchronous reads and writes to routes. The provider serializes writes, and the repository maps Postgres columns to domain fields. Row-level security scopes reads and writes to the authenticated owner.

- Typing in search changes the route's query state and filters the rendered list.
- Submitting a create or edit form changes pending state and disables the submit button. A failed write preserves the draft for retry.
- Restoring a note updates the shared collection and returns to Trash, where the restored note disappears.

## Existing browser notes

Phase 3 leaves `draft.notes` untouched. Browser storage is scoped to the original scheme, host, port, and profile. Vercel loads notes from Supabase for the signed-in account.

To manually import a note, open the Phase 2 app on its original origin and browser profile. Open the note, copy its title and body, then sign into Phase 3 with the intended owner account, create a note, paste, and save. Paste follows Draft's plain-text behavior. Reapply formatting and pin or Trash status if needed. A manually imported note gets a new ID and new timestamps.

## Run Locally

Install Node.js 22.12 or later with npm.

```bash
npm ci
cp .env.example .env.local
# Set the Supabase project URL and publishable key in .env.local.
npm run dev
```

Open `http://localhost:5173/#/notes`. To build the static site into `dist/` and preview it locally, run these commands and open `http://localhost:4173/#/notes`.

```bash
npm run build
npm run preview
```

### Run regression checks

Run the local repository regression checks with `node --test tests/note-repository.test.js`. To run the browser suite, start Vite with the fixture project settings below. The suite intercepts Supabase Auth and Data API requests in Chrome and checks routing, account switching, CRUD, retries, editor behavior, and preservation of browser notes. It uses disposable fixtures.

```bash
VITE_SUPABASE_URL=https://draft-test.supabase.co \
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_draft-fixture npm run dev
```

In a second terminal, run the suite with Google Chrome installed.

```bash
draft_browser_test="$(mktemp -d)"
npm install --prefix "$draft_browser_test" playwright@1.65.1
NODE_PATH="$draft_browser_test/node_modules" DRAFT_BROWSER_CHANNEL=chrome \
    node --test tests/hash-routes.test.cjs
```

To test the production bundle locally, run `npm run build` with the same fixture environment variables, then run `npm run preview` and set `DRAFT_URL=http://localhost:4173/` on the test command.

### Run the Phase 1 release

From the repository root, check out the tagged release in a separate worktree.

```bash
git worktree add --detach ../Draft-phase1 v1.0.0
cd ../Draft-phase1
./scripts/run.sh
```

Open `http://localhost:8000/#/notes`. Browser storage is scoped by origin, so data from port 8000 is separate from data on the Vite ports.

## Browser Compatibility

Draft targets modern browsers.

`crypto.randomUUID()` is used when available. A UUID fallback based on `crypto.getRandomValues()` is provided for contexts where `randomUUID()` is unavailable, including some non-secure HTTP environments.

Plain-text clipboard copy uses the modern Clipboard API in secure contexts and falls back to the browser's legacy copy command when necessary.

## Supabase and Vercel deployment

1. In Supabase, open the intended project. Use **Connect** to get the Project URL and **Settings → API Keys** to get the publishable key. Store them as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in local and Vercel environments. Keep privileged keys and database credentials outside the client and source control.
2. Apply the versioned migration from the repository root using an authorized Supabase CLI session. Confirm the project ref before applying it.

   ```bash
   supabase init
   supabase login
   supabase link --project-ref <project-ref>
   supabase db push --dry-run
   supabase db push
   supabase migration list
   ```

   Run `supabase init` only when the checkout has no `supabase/config.toml`. The SQL is in [the notes migration](supabase/migrations/20261201162948_20261202000000_create_notes.sql). Compare the local and remote versions in `supabase migration list` before pushing a migration. Apply the visibility and reactions migration before deploying the Explore interface.
3. In Supabase **Authentication → Providers → Email**, enable email and password sign-in. Under **Authentication → Users**, create two confirmed test accounts with distinct emails and passwords. Share the credentials privately with the testers. Set **Authentication → URL Configuration → Site URL** to the final Vercel production origin.
4. In Vercel, import the GitHub repository. Set **Settings → Environments → Production → Branch Tracking** to `phase3/release`. Use the repository root, Vite preset, `npm run build`, and `dist` as the output directory. In **Settings → Environment Variables**, define both Vite variables for Production and Preview. Use a separate test Supabase project for Preview if preview writes must be isolated from production. Redeploy after setting the variables.
5. Deploy the tested commit from `phase3/release`. In **Deployments**, verify its source commit and production domain. Ensure **Deployment Protection** allows visitors to reach the production domain and open it in a fresh browser session. Verify a protected detail URL on direct entry and refresh, complete CRUD with a disposable note, and verify persistence from a second same-account session. Use the other account to verify owner isolation.

See [Supabase migration deployment](https://supabase.com/docs/guides/deployment/database-migrations), [Vercel Git deployment](https://vercel.com/docs/git), and [Vercel environment variables](https://vercel.com/docs/environment-variables).

### Phase 2 GitHub Pages

GitHub Pages builds the React app from `phase2/react` and publishes `dist/` through the **Deploy Draft to GitHub Pages** workflow. In the repository’s **Settings → Pages**, use **GitHub Actions** as the publishing source. Push to `phase2/react` to deploy. The Vite build uses relative asset URLs under `/Draft/`.

## Roadmap

- **Phase 1 — Draft Vanilla:** tagged Vanilla JavaScript release
- **Phase 2 — Draft React:** local-first SPA with note management and rich-text editing. See the [migration guide](agent/guides/react-migration.md).
- **Phase 3 — Supabase and Vercel:** owner-scoped remote CRUD and email/password sign-in. Public deployment on Vercel.
- **ShareDraft:** collaborative sharing and editing remain a separate product direction.

## Phase 1 Release

The Phase 1 release is tagged as `v1.0.0`.
