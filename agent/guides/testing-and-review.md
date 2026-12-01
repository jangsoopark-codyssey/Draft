# Testing and Review

## Roles and Verification Order

1. The lead agent defines the scope, acceptance criteria, interfaces, and baseline commit.
2. A test authoring agent writes acceptance tests independently of the feature implementation agent. Reuse existing tools and tests where possible. Assert observable storage, routing, form, and editor behavior.
3. A test execution agent runs the repository checks and applicable browser scenarios against the integrated change. Record commands, exit status, reproduction steps, and expected and actual results. Explain any skipped checks and identify the outstanding work.
4. A reviewer who did not implement the feature or author its tests checks the final diff and verification results. Report severity, file and line, reproduction conditions, and user impact for each finding.
5. The lead agent integrates fixes and reruns affected checks. Record the results and open items in `agent/handoff/` and commit the work.

## Phase 2 Acceptance Criteria

| Area | Verify |
| --- | --- |
| SPA navigation | Open and refresh the existing Notes, Pinned, and Trash list and detail hash URLs. Check back and forward navigation, unknown routes, missing note IDs, at least five page routes, and shared navigation. |
| Note workflows | Create, list, view, edit, autosave, search, pin, unpin, trash, restore, and permanently delete notes. Check list and detail state immediately after changes and after refresh. |
| Storage compatibility | Seed Phase 1 `draft.notes` records and verify titles, bodies, IDs, pinned and deleted flags, and timestamps. Test on the same browser profile and origin, including scheme, host, and port. When the dev server uses a different origin, seed the Phase 1 fixture there. |
| Forms and UI states | Check controlled create and edit inputs, required-field errors, duplicate submission prevention, pending UI, navigation or refresh on success, and visible failures. Exercise loading, error, empty, and retry states. |
| React structure | Check the separation of route screens, UI components, and hooks or utilities. Map at least eight prop-driven reusable components, one read or write hook, and three event-to-state-to-render flows to working code and UI. |
| Editor and clipboard | Check bold, italic, headings, lists, links, clear formatting, multi-block formatting, and selection-aware toolbar state. Verify external content pastes as plain text, plain-text copy preserves the original note formatting, and legacy plain-text notes open in the editor. |
| Layout and input | Check the desktop three-pane layout, mobile list-to-editor and back navigation, toolbar wrapping, keyboard operation, and touch selection and editing. |

Automate storage logic and form validation. Verify text selection, clipboard behavior, and responsive layout in a real browser. Use fixtures or a test storage implementation to reproduce failures and protect personal note data.

During review, check that edits survive navigation, failed saves leave data consistent, and late responses cannot overwrite the current view state. Inspect how stored HTML and user-entered links are rendered. Complete the remote CRUD and deployed URL checks in Phase 3 after the Supabase and Vercel integration.
