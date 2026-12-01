# Phase 3 Release Guide

Implement the B1-2 SPA release on `phase3/release`. Extend the React/Vite app merged into `main` with Supabase Auth, private Supabase-backed note CRUD and a publicly accessible Vercel deployment. Use the attached B1-2.SPA.pdf as the mission reference when available. The acceptance criteria below capture its mandatory requirements.

## Start here

- Confirm the branch, working tree, and latest relevant record in `agent/handoff/`.
- Read the [workflow](workflow.md) and [testing and review guide](testing-and-review.md). Use the [React migration guide](react-migration.md) for Phase 2 context.
- Follow the existing feature implementation, test authoring, test execution, and independent review roles. Keep the lead agent responsible for integration, the handoff, and the Meta-style commit.
- Inspect the existing note repository contract, NotesProvider, useNotes, route forms, and browser tests. Record the planned data flow, access model, and acceptance checks before editing.

## Routes and session

| Main page | Access | Purpose |
| --- | --- | --- |
| `#/notes` | Signed in | Browse and manage notes |
| `#/pinned` | Signed in | Browse pinned notes |
| `#/trash` | Signed in | Restore or permanently delete notes |
| `#/login` | Public | Sign in with Supabase Auth |
| `#/profile` | Signed in | Show the signed-in email and provide sign-out |

Keep the existing note creation, detail, and edit routes under the same protection. Keep Not Found for unknown URLs. While the initial session is loading, show a pending state. Redirect unauthenticated visitors to Login and return them to the requested internal route after sign-in, defaulting to Notes. Add Profile to the signed-in navigation. On sign-out or account change, clear cached note data and ignore stale responses from the previous session.

## Implementation order

1. **Define remote storage.** Add a versioned SQL migration for one notes table. Preserve the domain fields for ID, title, content, pinned and deleted flags, and creation and update timestamps. Define constraints and map database column names at the repository boundary. Use Supabase Auth and RLS to scope every note to its authenticated owner. Require a valid owner ID and enforce ownership for select, insert, update, and delete. Reject unauthenticated access and attempts to read, mutate, or assign a note to another owner.
2. **Implement authentication and profile.** Use email and password as the initial sign-in method. Show validation, pending, and error states. Read profile information from the authenticated user and implement sign-out. Document how to provision a test account without publishing credentials. Authentication is a B1-2 bonus and part of this release's scope.
3. **Connect remote CRUD.** Reuse the existing asynchronous repository interface and provider where practical. Use Supabase as the source of truth for production reads and writes. Preserve note creation, detail, explicit edit, autosave, search, pinning, Trash, restore, permanent deletion, rich-text sanitization, and plain-text clipboard behavior. Keep pending writes and failed requests visible. Preserve user input on failed saves, prevent duplicate form submissions, and guard against stale reads and out-of-order autosaves. Surface configuration and request errors without silently switching to local storage.
4. **Preserve local data.** Keep existing `draft.notes` data intact. Document that browser storage is origin-scoped and the Vercel origin starts with remote data. Any transfer of existing notes requires an explicit user action and a documented import path, with private notes limited to owner-scoped storage.
5. **Prepare Vercel.** Keep the existing hash URLs unless a routing change is required. Verify the Vite build and direct entry or refresh of a detail URL on Vercel. Document the Vite build command, output directory, Supabase migration setup, and Preview and Production environment configuration. Add an example environment file with placeholder values and verify local environment files are ignored. Expose only the Supabase project URL and publishable client key through Vite variables. Keep database credentials and privileged keys outside source, logs, and browser bundles. Verify that the GitHub Pages workflow continues to serve its Phase 2 branch.
6. **Deploy and document.** Use the available authorized Supabase and Vercel projects. Verify the production deployment in a fresh browser session. Update README with the technology stack, local installation and run commands, environment variable names, migration steps, deployment steps, GitHub source URL, and verified public Vercel URL. Record any account access or configuration blocker and the exact remaining verification.

## Release acceptance

| Area | Required evidence |
| --- | --- |
| React SPA | React 18 or later. At least five working page routes, with shared navigation, list and detail routes, and a Not Found view. Verify direct entry, refresh, and back navigation. |
| Authentication and profile | Verify invalid and valid sign-in, protected deep links, session restoration after refresh, profile email, and sign-out. With two test accounts, verify UI and database-level isolation for reads and writes. |
| React structure | Separate route pages, reusable components, and hooks or utilities. Identify at least eight reusable components whose props change behavior or output, one custom hook for a read or write flow, and three event → state → render examples. |
| Forms and async UI | Verify controlled create and edit forms, required-field validation, visible validation and request errors, pending submission feedback, and reusable loading, error, and empty states. Verify successful forms navigate or refresh the affected view. |
| Remote data | On Vercel, create a disposable note, verify list and ID-based detail, edit and refresh to confirm persistence, then delete and verify list and detail reflect deletion. Check Trash and restore separately. Confirm the change in Supabase or in a second browser session signed in as the same account. |
| Regression and submission | Run the existing repository and browser checks, exercise remote failure and retry, and verify the public Vercel URL externally. Record commands, outcomes, route and component mappings, and outstanding checks in the handoff. |

Deliver the implementation, migration, configuration examples, README, and handoff on `phase3/release`. Include the tested commit and both submission URLs in the completion report. Mark deployment or smoke tests as pending if they could not be verified.
