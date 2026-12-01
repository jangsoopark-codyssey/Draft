# Draft

Draft is a lightweight, browser-based personal note application built with Vanilla JavaScript.

It was created for a simple workflow: quickly write notes in the browser, keep lightweight rich-text formatting when needed, and remove formatting when copying or pasting text between web pages, documents, and other tools.

## Live Demo

- GitHub Pages: https://jangsoopark-codyssey.github.io/Draft/#/notes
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

## Project Structure

```text
Draft/
├── index.html
├── README.md
├── css/
│   ├── variables.css
│   └── style.css
├── js/
│   ├── main.js
│   ├── router.js
│   └── repositories/
│       └── note-repository.js
└── scripts/
    └── run.sh
```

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

No package installation or build step is required.

```bash
git clone https://github.com/jangsoopark-codyssey/Draft.git
cd Draft
./scripts/run.sh
```

Then open:

```text
http://localhost:8000
```

You can also start a server directly from the project root:

```bash
python3 -m http.server 8000
```

Opening `index.html` through a local HTTP server is recommended because Draft uses browser APIs and ES modules.

## Browser Compatibility

Draft targets modern browsers.

`crypto.randomUUID()` is used when available. A UUID fallback based on `crypto.getRandomValues()` is provided for contexts where `randomUUID()` is unavailable, including some non-secure HTTP environments.

Plain-text clipboard copy uses the modern Clipboard API in secure contexts and falls back to the browser's legacy copy command when necessary.

## Deployment

Draft is a static site and can be deployed directly with GitHub Pages. The current Phase 1 deployment is available at the Live Demo link above.

## Roadmap

- **Phase 1 — Draft Vanilla:** current Vanilla JavaScript implementation
- **Phase 2 — Draft React:** migrate the local-first SPA to React. See the [migration guide](agent/guides/react-migration.md).
- **Phase 3 — Supabase and Vercel:** connect remote note CRUD and deploy the React SPA.
- **ShareDraft:** collaborative sharing and editing remain a separate product direction.

## Phase 1 Release

The Phase 1 release is tagged as `v1.0.0`.
