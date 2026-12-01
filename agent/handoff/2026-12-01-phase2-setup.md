# 2026-12-01 Phase 2 작업 지침 구성

## 작업 기준

- 저장소 `jangsoopark-codyssey/Draft`, 작업 브랜치 `phase2/react`
- 시작 커밋 `5737565531f9cabb9145766cfa153b274034d979` (`main`, Phase 1 릴리스 `v1.0.0`이 가리키는 커밋)
- B1-2.SPA의 React 요구사항을 Phase 2에 적용하고, Supabase 원격 CRUD와 Vercel 배포를 Phase 3에 적용하는 개발 지침을 구성했습니다.

## 변경 결과

- `AGENTS.md`에 작업 시작 절차와 가이드 경로를 연결했습니다.
- `agent/guides/`에 React 전환 기준, 하위 에이전트 역할, 테스트 및 리뷰 절차를 작성했습니다.
- `README.md`의 로드맵에 Phase 2 React 전환과 Phase 3 원격 CRUD·배포 범위를 반영했습니다.
- `agent/handoff/TEMPLATE.md`에 작업 재개에 필요한 기준 커밋, 환경, 검증 결과, 남은 작업란을 마련했습니다.
- Vite, JavaScript, React Router는 첫 구현에서 검토할 기본안입니다. Phase 1의 해시 경로와 노트 저장 형식을 호환성 기준으로 삼았습니다.

## 실행 환경과 검증

- Phase 1 재현은 저장소 루트에서 `./scripts/run.sh`를 실행한 후 `http://localhost:8000`에 접속합니다. 현재 문서 작업에는 추가 설치나 환경변수가 필요하지 않습니다.
- 테스트·리뷰 가이드 작성과 독립 문서 리뷰를 하위 에이전트에 위임했습니다. 총괄 Codex는 변경 범위, 상대 링크와 `git diff --cached --check`를 확인했습니다.
- 이 커밋은 Markdown 변경이므로 앱 테스트는 다음 구현 작업에서 실행합니다.

## 남은 작업과 재개 순서

1. `git status --short --branch` 및 `git log -1 -- agent/handoff/2026-12-01-phase2-setup.md`로 브랜치와 인수인계 커밋을 확인합니다.
2. `agent/guides/react-migration.md`의 구현 순서에 따라 Phase 1을 실행하고, 목록·상세 경로와 대표 편집 동작의 기준을 기록합니다.
3. 총괄 Codex가 React 진입점 및 공통 레이아웃 범위를 잡고 구현·테스트 코드·테스트 실행·리뷰 작업을 배정합니다. 초기 구현 커밋에는 설치·실행·빌드 명령을 README와 인수인계에 남깁니다.
