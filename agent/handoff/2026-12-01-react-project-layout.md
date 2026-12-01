# 2026-12-01 React Project Layout

## Starting Point

- Repository `jangsoopark-codyssey/Draft`, branch `phase2/react`, base `20ca037`.
- Use the original top-level `index.html`, `css/`, and `js/` layout for the React app. Remove the parallel Vanilla implementation from the Phase 2 branch. Preserve React behavior, existing URLs, and the Phase 1 note format.

## Changes

- `index.html` loads `js/main.jsx`. React modules now live in `js/` and the former `src/app.css` is `css/app.css`. The moved files are byte-for-byte identical except for the stylesheet import in the entry point.
- Removed the Vanilla entry point, router, note repository, and Python launcher from the React branch. Cleaned out unused Vanilla CSS selectors. The complete Phase 1 app remains available at `v1.0.0` (`5737565`).
- Updated the repository test import, README project layout, and migration guide. The storage key and data format remain compatible with Phase 1.

## Environment and Verification

- Node.js 22.22.2, npm 10.9.7, Vite 8.4.0, Playwright 1.65.1, and Chrome on macOS arm64. No app environment variables are required.
- The lead verified moved file contents and confirmed that the Phase 1 source remains in the tag. An independent review confirmed the import paths and found no references to the removed CSS selectors in the live app.
- The test executor verified `npm run build` and all seven tests in `node --test tests/note-repository.test.js`. Vite development and preview started on ports 5182 and 4182. With an isolated Chrome context and `DRAFT_URL` set to each origin, `node --test tests/hash-routes.test.cjs` passed all 24 cases on both servers, with zero skips.

## Remaining Work and Resume Steps

1. Run `npm ci` and `npm run dev` from the repository root. For Phase 1, use the separate tagged worktree documented in the README.
2. Start Phase 3 from `js/hooks/NotesProvider.jsx` and `js/lib/noteRepository.js` when adding remote storage.
