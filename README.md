# Draft

Draft is a lightweight, browser-based personal note application. Phase 2 uses React, Vite, and React Router.

It was created for a simple workflow: quickly write notes in the browser, keep lightweight rich-text formatting when needed, and remove formatting when copying or pasting text between web pages, documents, and other tools.

## Live Demo

- Draft on GitHub Pages: https://jangsoopark-codyssey.github.io/Draft/#/notes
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

## Phase 2

**New Note** opens a form. Enter a title and choose **Create Note** to save and open the note. The regular detail screen autosaves as you type. **Edit** opens a form that saves when you choose **Save Changes**. Leaving that form discards changes you have yet to submit. Trash details are read-only and provide actions to restore or permanently delete the note.

The shared layout links to Notes, Pinned, and Trash. Opening the app without a hash takes you to `#/notes`. Existing list and detail links support direct entry and refresh. Search filters titles and note text as you type. On desktop the editor stays open while the list is filtered. On mobile, use the editor’s back link to return to the list. Unknown routes show a Not Found page.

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

`NotesProvider` owns the shared note list and exposes asynchronous reads and writes through `useNotes`. Its read effect reloads when the repository changes, listens for storage updates from other tabs, and ignores superseded responses. The local repository validates records before writing. If saved data is unreadable, the app shows an error and offers **Retry**.

Route forms own the current title and body. The detail editor updates clean fields when storage changes and submits only edited fields. A failed write keeps the draft and reports an error. An explicit submission rejects duplicate clicks while pending. A successful restore updates the shared collection and returns to the Trash list, where the restored note disappears.

## Data Model

Notes are stored locally in the browser under the `draft.notes` key.

```js
{
    id: "...",
    title: "Untitled",
    content: "<p>Note content</p>",
    pinned: false,
    deleted: false,
    createdAt: "ISO_DATE_STRING",
    updatedAt: "ISO_DATE_STRING",
}
```

No server or account is required. Phase 2 reads Phase 1 data on the same origin and browser profile. Legacy notes with `mode: "plain"` are converted for display and remain plain text in storage until you edit their body. Saved HTML is sanitized before rendering.

To test with notes from the local Phase 1 server, stop that server and run `npm run dev -- --port 8000 --strictPort`. Use the same host, scheme, and browser profile you used for Phase 1.

## Run Locally

Install Node.js 20.19+ on the 20.x line, or Node.js 22.12 or later, with npm.

```bash
npm ci
npm run dev
```

Open `http://localhost:5173/#/notes`. To build the static site into `dist/` and preview it locally, run these commands and open `http://localhost:4173/#/notes`.

```bash
npm run build
npm run preview
```

### Run regression checks

Run the repository tests with `node --test tests/note-repository.test.js`. With the dev server running and Google Chrome installed, run the browser suite for routing, editing, note actions, and storage compatibility.

```bash
draft_browser_test="$(mktemp -d)"
npm install --prefix "$draft_browser_test" playwright@1.65.1
NODE_PATH="$draft_browser_test/node_modules" DRAFT_BROWSER_CHANNEL=chrome \
    node --test tests/hash-routes.test.cjs
```

Set `DRAFT_URL=http://localhost:4173/` to check the production preview.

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

## Deployment

GitHub Pages builds the React app from `phase2/react` and publishes `dist/` through the **Deploy Draft to GitHub Pages** workflow. In the repository’s **Settings → Pages**, use **GitHub Actions** as the publishing source. Push to `phase2/react` to deploy. The Vite build uses relative asset URLs under `/Draft/`.

## Roadmap

- **Phase 1 — Draft Vanilla:** tagged Vanilla JavaScript release
- **Phase 2 — Draft React:** local-first SPA with note management and rich-text editing. See the [migration guide](agent/guides/react-migration.md).
- **Phase 3 — Supabase and Vercel:** connect remote note CRUD and deploy the React SPA.
- **ShareDraft:** collaborative sharing and editing remain a separate product direction.

## Phase 1 Release

The Phase 1 release is tagged as `v1.0.0`.
