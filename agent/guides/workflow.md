# Codex 작업 흐름

1. 총괄 Codex가 브랜치, 기준 커밋, 작업 트리, 관련 최신 인수인계와 요구사항을 확인합니다. 작업 범위와 완료 기준을 파일 경로와 사용자 시나리오로 정의합니다.
2. 기능 구현 에이전트에 제품 코드, 테스트 코드 에이전트에 테스트 파일을 배정합니다. 계약과 수정 경로가 독립적이면 병행하고, 공통 파일 편집은 총괄이 조율합니다.
3. 총괄이 변경을 통합한 뒤 테스트 실행 에이전트에 명령과 시나리오를 전달합니다. 리뷰 에이전트는 통합 diff와 검증 결과를 확인합니다. 역할별 세부 기준은 [검증 가이드](testing-and-review.md)를 따릅니다.
4. 총괄이 발견 사항을 반영하거나 보류 이유를 기록하고 필요한 검증을 재실행합니다. 하위 에이전트가 만든 변경과 사용자 작업을 구분하여 커밋 범위를 확인합니다.
5. [인수인계 양식](../handoff/TEMPLATE.md)을 복사해 `agent/handoff/YYYY-MM-DD-작업명.md`를 작성합니다. 기준 커밋, 변경 파일, 검증 결과, 다음 작업 재개 명령을 남깁니다. 실제 제품 코드를 바꾸지 않은 문서 작업도 기록합니다.
6. 결과물과 인수인계 파일을 함께 스테이징하고 `git diff --cached --check` 및 스테이징된 파일 목록을 확인한 후 커밋합니다. 총괄만 커밋을 생성하며 원격 반영, PR, 병합은 요청 범위에 따릅니다.

## 다른 환경에서 재개

- 저장소를 받은 뒤 현재 브랜치와 HEAD를 인수인계의 브랜치 및 기준 커밋과 대조합니다. 인수인계가 포함된 커밋은 `git log -1 -- agent/handoff/<파일명>`으로 찾습니다.
- 최신 기록의 준비 및 검증 명령으로 환경을 재현하고 남은 작업의 첫 항목부터 진행합니다. 아직 공유되지 않은 브랜치라면 원래 환경에서 커밋을 공유해야 새 환경에서 이어갈 수 있습니다.
- 기록에는 저장소 기준 상대 경로, 런타임 버전, 필요한 환경변수 이름, 재현 조건을 적습니다. 환경변수 값과 개인 노트는 기록에서 제외합니다.

## Meta 스타일 커밋

제목은 영어 명령형으로 작성합니다. 빈 줄 뒤 `Summary:`에 변경 내용과 이유를, `Test Plan:`에 실행한 검증과 결과를 적습니다. 미실행 항목은 이유를 기록합니다.

```text
Add React migration workflow

Summary:
Define the React scope and coordinate work through focused agent guides.
Record the continuation procedure alongside each completed change.

Test Plan:
- Run git diff --cached --check.
- Verify relative Markdown links.
```
