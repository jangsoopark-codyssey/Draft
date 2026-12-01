# 2026-12-01 React GitHub Pages

## Starting Point

- Branch `phase2/react`, base `908bcac`. Deploy the React build to the existing Draft GitHub Pages URL.
- The Pages API reported legacy publishing from the root of `main`.

## Changes

- Added `.github/workflows/pages.yml` to install dependencies, test the repository, build with Vite, and publish `dist/` from `phase2/react`.
- Documented GitHub Pages publishing in the README.

## Environment and Verification

- Local Vite build and all seven repository tests passed using Node 22.22.2. Validated workflow YAML and checked that the built entry loads assets using relative URLs.

## Remaining Work and Resume Steps

1. Check the Pages workflow and verify the published site at `https://jangsoopark-codyssey.github.io/Draft/#/notes`.
