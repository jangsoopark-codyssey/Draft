# 2026-12-02 Phase 3 Release Planning

## Starting Point

- Repository and branch are `jangsoopark-codyssey/Draft` and `phase3/release`.
- The branch was created from `main` at `ed4e307e16249fa0210346ff22ff17d7f140da50`, which contains the Phase 2 React implementation.
- The request covered branch creation and work instructions for the B1-2 SPA release with Supabase and Vercel.

## Changes

- Replaced the Phase 2 entry instructions in `AGENTS.md` with the Phase 3 implementation order and release acceptance criteria.
- Retained the existing harness and hash URLs as the starting point. The privacy model remains an implementation decision.

## Environment and Verification

- Cross-checked the PDF requirements against the README, package manifest, and existing guides.
- Read back the instructions from the release branch and confirmed all three referenced guides exist.
- The changes are documentation only. Build, remote CRUD, and deployment verification are pending implementation.

## Remaining Work and Resume Steps

1. Check out `phase3/release`, read `AGENTS.md`, and inspect the note repository contract and provider.
2. Establish the access model and versioned Supabase migration, then implement and verify the remaining release steps in order.
