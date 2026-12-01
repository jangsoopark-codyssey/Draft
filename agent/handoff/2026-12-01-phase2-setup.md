# 2026-12-01 Phase 2 Workflow Setup

## Starting Point

- Repository `jangsoopark-codyssey/Draft`, branch `phase2/react`
- Base commit `5737565531f9cabb9145766cfa153b274034d979` on `main`, tagged as Phase 1 release `v1.0.0`
- Define how B1-2.SPA React requirements apply to Phase 2, with remote CRUD through Supabase and deployment through Vercel scheduled for Phase 3.

## Changes

- Linked the startup instructions and guides in `AGENTS.md`.
- Documented migration requirements, agent responsibilities, and testing and review procedures in `agent/guides/`.
- Updated the roadmap in `README.md` to reflect the Phase 2 migration and Phase 3 remote CRUD and deployment.
- Added `agent/handoff/TEMPLATE.md` to capture the base commit, environment, results, and next steps.
- Listed Vite, JavaScript, and React Router as candidates for initial implementation. Used Phase 1 hash routes and the existing note format as compatibility requirements.

## Environment and Verification

- To run Phase 1, execute `./scripts/run.sh` from the repository root and open `http://localhost:8000`. The documentation task required no additional dependencies or environment variables.
- Subagents authored the verification guide and independently reviewed the documentation. The lead agent checked the scope and relative links and ran `git diff --cached --check`.
- Application tests were deferred to the first implementation task because this commit changed Markdown only.

## Remaining Work and Resume Steps

1. Check the branch and handoff commit with `git status --short --branch` and `git log -1 -- agent/handoff/2026-12-01-phase2-setup.md`.
2. Follow the implementation order in `agent/guides/react-migration.md`. Run Phase 1 and record baseline list, detail, and editing workflows.
3. Scope the React entry point and shared layout. Delegate implementation, test authoring, test execution, and review. Record installation, run, and build commands in the README and implementation handoff.
