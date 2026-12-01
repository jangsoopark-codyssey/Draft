# Draft

Draft is a lightweight, browser-based personal note application. Phase 2 starts with a React SPA using Vite and React Router.

It was created for a simple workflow: quickly write notes in the browser, keep lightweight rich-text formatting when needed, and remove formatting when copying or pasting text between web pages, documents, and other tools.

## Live Demo

- Phase 1 on GitHub Pages: https://jangsoopark-codyssey.github.io/Draft/#/notes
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
#/notes/:id
#/pinned
#/pinned/:id
#/trash
#/trash/:id
```

## Phase 2

The shared layout links to Notes, Pinned, and Trash. Opening the app without a hash takes you to `#/notes`. The six routes above support direct entry and refresh. Unknown routes show a Not Found page with a way back to Notes.

`src/main.jsx` mounts React and sets up hash routing. `src/App.jsx` defines the routes and renders screens from `src/pages/` inside the shared layout in `src/components/`. The list screens are placeholders and the detail screens display the ID from the URL. Storage, note operations, and the editor will be connected in later tasks.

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

No server or account is required in Phase 1. Data is therefore specific to the current browser profile and is not synchronized between devices.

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

### Check hash routes in Chrome

With the dev server running and Google Chrome installed, install Playwright in a temporary directory and run the browser suite.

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

## Phase 1 Browser Compatibility

Draft targets modern browsers.

`crypto.randomUUID()` is used when available. A UUID fallback based on `crypto.getRandomValues()` is provided for contexts where `randomUUID()` is unavailable, including some non-secure HTTP environments.

Plain-text clipboard copy uses the modern Clipboard API in secure contexts and falls back to the browser's legacy copy command when necessary.

## Deployment

For a Phase 2 static deployment, run `npm run build` and publish the contents of `dist/`. The live demo above runs the tagged Phase 1 release.

## Roadmap

- **Phase 1 — Draft Vanilla:** tagged Vanilla JavaScript release
- **Phase 2 — Draft React:** migrate the local-first SPA to React. See the [migration guide](agent/guides/react-migration.md).
- **Phase 3 — Supabase and Vercel:** connect remote note CRUD and deploy the React SPA.
- **ShareDraft:** collaborative sharing and editing remain a separate product direction.

## Phase 1 Release

The Phase 1 release is tagged as `v1.0.0`.
