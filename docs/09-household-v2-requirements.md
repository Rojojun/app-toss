# 1인가구 v2 기획 요구사항 및 구현 추적

> 2026-11-23: [기존 기획·디자인 보완](12-product-design-audit.md)에 전체 흐름과 누락 상태를 대조했다. 화면 보완안은 `miniapp/design/planning-v3/index.html`이며 아래 요구사항의 구현·검증 상태를 완료로 바꾸지 않는다.

> 2026-10-17 최신 코드·Linear 동기화는 [작업 기록](10-work-linear-sync.md)을 함께 따른다. 화면 로컬 구현은 완료 승인과 다르다. H10 완료 화면 재조회 결함은 ROJ-32, 조회 오류 표시는 ROJ-35, 실제 화면 수용 검증은 ROJ-31로 관리하며 최종 E2E(ROJ-21)를 차단한다. H12/14는 여전히 미완료다.

## 문서의 역할과 우선순위

이 문서는 기존 [v2 화면 기획안](../miniapp/design/wireframes-v2.html)의 요구사항을 추적하기 위한 색인이다. 코드를 정당화하기 위해 기획을 바꾸거나, 제안·미확정 정책을 승인된 정책으로 바꾸는 문서가 아니다.

1. 사용자가 확정한 요구사항이 우선한다: SINGLE/FAMILY 설정, 초기 가구 선택, 개인 설정에서 변경, 초대 파기 사전 고지, 구성원 강제 탈퇴 대신 양도 방향.
2. 1인가구의 구체적 화면·분기·실패 흐름은 v2 원문을 따른다. 원문에서 미확정으로 표시한 정책은 확정 전까지 출시 승인할 수 없다.
3. [제품 기획 v0.1](01-product-plan.md)은 기존 물품·인증·공동 관리의 기획 근거다. v2에서 다루지 않은 기존 기능을 구현 편의로 변경하지 않는다.
4. [API 계약](03-api-contract.md)·OpenAPI·테스트·Linear는 기획의 하위 산출물이다. API가 구현됐거나 테스트가 통과했다는 이유만으로 제품 기획 완료로 판단하지 않는다.

## 요구사항 추적표

판정 기준일: 2026-10-16. 코드 구현과 사용자 수용 검증을 구분한다.

| ID | v2 원문 근거 | 요구사항 | 현재 판정 | Linear |
| --- | --- | --- | --- | --- |
| H01 | 01 초기 가구 선택, A1/A2 | 유형 선택 후 이름/닉네임 설정, 유형 포함 생성, 선택 전 다음 불가 | 구현·빌드 확인, 실제 화면 검증 대기 | [ROJ-17](https://linear.app/rojojun/issue/ROJ-17) |
| H02 | A2 설명 | 설정 중 종료 시 이어가기, 초대 링크는 별도 참여 흐름 | 초안 저장 구현, 재진입·링크 실제 검증 대기 | [ROJ-17](https://linear.app/rojojun/issue/ROJ-17) |
| H03 | B1 개인 설정 | 변경 대상 가구 이름·유형·내 권한 표시 | 실제 화면 구현·빌드 확인, E2E 대기 | [ROJ-18](https://linear.app/rojojun/issue/ROJ-18) |
| H04 | 정책표 동일 유형 | 현재 유형 선택 시 저장 비활성화, 기존 초대 유지 | 서버 테스트 통과, 설정 UI 구현·빌드 확인, E2E 대기 | [ROJ-6](https://linear.app/rojojun/issue/ROJ-6), [ROJ-16](https://linear.app/rojojun/issue/ROJ-16), [ROJ-18](https://linear.app/rojojun/issue/ROJ-18) |
| H05 | 정책표 혼자 남은 관리자 | 현재 가구를 SINGLE로 변경, 물품/기록 유지, 초대 파기 사전 고지 | 서버 구현·검증, UI 구현·빌드 확인, E2E 대기 | [ROJ-18](https://linear.app/rojojun/issue/ROJ-18) |
| H06 | 정책표 SINGLE→FAMILY | 기존 가구의 물품/기록 유지, 선택적으로 초대, 혼자여도 FAMILY 유지 | 서버 구현, UI 구현·빌드 확인, E2E 대기 | [ROJ-18](https://linear.app/rojojun/issue/ROJ-18) |
| H07 | B3/B4, 관리자 정책표 | 다른 구성원이 있으면 본인을 제외한 양도 대상 선택→최종 확인→상대 수락 없는 즉시 양도/탈퇴/새 SINGLE 생성, 기존 가구 초대 유지 | 정책 확정, 서버 반영, UI 구현·빌드 확인, E2E 대기 | [ROJ-8](https://linear.app/rojojun/issue/ROJ-8), [ROJ-19](https://linear.app/rojojun/issue/ROJ-19), [ROJ-24](https://linear.app/rojojun/issue/ROJ-24) |
| H08 | 일반 구성원 정책표, 확정 필요 노트 | 구성원은 양도 없이 본인 탈퇴 후 새 SINGLE 생성 | 기존 초대 유지 정책 확정·서버 구현, UI 구현·빌드 확인, E2E 대기 | [ROJ-8](https://linear.app/rojojun/issue/ROJ-8), [ROJ-19](https://linear.app/rojojun/issue/ROJ-19), [ROJ-24](https://linear.app/rojojun/issue/ROJ-24) |
| H09 | B4 확인, 마지막 확인 전 무변경 | 권한 이전 대상·데이터가 남는 곳·빈 새 공간·분리 시 기존 초대 유지(동일 가구 유형 변경 시 초대 만료) 명시, 확인 전 변경 없음, 중복 제출 방지 | 서버 원자성 검증, 실제 확인 UI 구현·빌드 확인, E2E 대기 | [ROJ-19](https://linear.app/rojojun/issue/ROJ-19) |
| H10 | B5 전환 완료 | 양도/탈퇴 결과와 새 공간 준비를 알리고 새 가구를 열기 | 완료 화면·새 가구 연결 구현, 실제 E2E 대기 | [ROJ-19](https://linear.app/rojojun/issue/ROJ-19), [ROJ-27](https://linear.app/rojojun/issue/ROJ-27) |
| H11 | 초대는 다인가구에서만 노트 | SINGLE 멤버 화면은 ‘다인가구로 바꾸고 초대하기’, 신규 가입 제한 | SINGLE 초대 진입을 설정으로 연결, FAMILY 전환 후 초대 제공, E2E 대기 | [ROJ-18](https://linear.app/rojojun/issue/ROJ-18), [ROJ-28](https://linear.app/rojojun/issue/ROJ-28) |
| H12 | 초대는 다인가구에서만 노트 | 설정 변경으로 만료된 링크는 해당 사유와 새 코드 요청 안내 | 초대 행 삭제로 사유 식별 불가, UI도 일반 오류만 표시 | [ROJ-25](https://linear.app/rojojun/issue/ROJ-25) |
| H13 | 양도 대상 탈퇴/권한 변경 행 | 실패하면 전체 취소, 최신 구성원 재조회·재선택 안내 | 서버 롤백/경합 검증, 확정 오류 시 구성원 재조회·대상 초기화 구현, E2E 대기 | [ROJ-19](https://linear.app/rojojun/issue/ROJ-19), [ROJ-29](https://linear.app/rojojun/issue/ROJ-29) |
| H14 | 처리 실패/응답 유실 행 | 실패 시 기존 상태 유지, 응답 유실 시 처리 결과 확인 후 복구/재시도, 중복 새 가구 없음 | 중복 생성 차단만 검증. 응답 유실 시 재송신 차단·소속 확인 안내만 추가. 결과 식별·복구 계약은 미구현 | [ROJ-26](https://linear.app/rojojun/issue/ROJ-26) |
| H15 | 여러 가구 노트 | 선택한 가구만 변경, 다른 소속 유지, 완료 후 새 가구 선택 및 캐시 정리 | 서버 가구 단위 처리, 다중 가구 UI/E2E 검증 미완료 | [ROJ-19](https://linear.app/rojojun/issue/ROJ-19), [ROJ-21](https://linear.app/rojojun/issue/ROJ-21), [ROJ-29](https://linear.app/rojojun/issue/ROJ-29) |
| H16 | v2 머리말·범위 | 1인가구 전용 알림 정책은 이번 화면 기획 범위 제외 | 정책 미정, 완료로 판단하지 않음 | [ROJ-23](https://linear.app/rojojun/issue/ROJ-23) |

초기 생성은 v1/v2에서 생성 후 홈으로 이어지는 흐름이다. 별도 생성 완료 페이지를 필수로 추가하지 않는다. H10은 **가구 분리 전환** 완료 화면에 관한 요구사항이다.

## 사용자 확정 정책 — 2026-10-15

- P01 확정: 가구장이 새 SINGLE로 분리할 때 남은 구성원 중 한 명을 지정하여 상대 수락 없이 즉시 가구장으로 만든다.
- P02 확정: 가구장·일반 구성원 모두 분리 후 기존 FAMILY의 초대 코드를 유지한다. 4인 가구에서 본인만 나오면 남은 3인 가구는 기존 물품·기록·초대로 계속 운영하며 본인은 빈 새 SINGLE을 시작한다. 같은 가구 자체의 유형 변경에만 기존 초대 파기를 적용한다.
- 설정 진입 위치는 v2 B1의 ‘내 설정’ 흐름을 기준으로 구현한다. 직전 대화에서 제안한 ‘구성원 화면으로 대체’는 승인된 변경이 아니므로 기획으로 채택하지 않는다.

P01/P02 사용자 결정을 [ROJ-24](https://linear.app/rojojun/issue/ROJ-24)에 기록한다. 정책 결정 차단은 해소되지만 [ROJ-8](https://linear.app/rojojun/issue/ROJ-8)의 응답 유실 복구(H14), [ROJ-13](https://linear.app/rojojun/issue/ROJ-13)의 H12/H14 계약 및 실제 UI/E2E는 별도 미완료다.

## 기존 기획과의 충돌 — 임의로 코드에 맞춰 고치지 않음

기존 제품 기획은 부족 진입 시 1회 알림, 동의/신청 확인, 수신자별 발송 상태를 요구한다. 현재 코드는 재고 0 진입 후 지연·반복 알림이며 발송 경로가 위 정책과 다르다. v1 와이어프레임에는 반복 알림안도 있어 문서끼리 충돌한다. [ROJ-30](https://linear.app/rojojun/issue/ROJ-30)의 기획 대조 작업으로 어느 규칙이 승인됐는지 확인한다. 이번 v2 작업에서 기존 알림을 임의 수정하거나 출시 완료로 선언하지 않는다.

## 완료 규칙

- 구현 산출물 이슈: 코드·문서·테스트의 명시된 범위를 완료해도 기능 전체 승인과 구분한다.
- 사용자 기능 이슈: 기획의 정상/취소/오류/재진입/권한 분기까지 검증해야 Done이다.
- 기획 미확정이나 요구사항 누락이 남으면 In Review 또는 Backlog로 유지하고 실제 Blocked by로 연결한다.
- 최종 [ROJ-21](https://linear.app/rojojun/issue/ROJ-21)은 H01~H15 및 정책 확정 증거를 확인해야 한다. 알림 H16은 별도 범위로 유지한다.
- 이 문서의 추적 결과를 API 계약과 Linear의 상위/하위 작업·완료 조건에 동일하게 반영한다.


## 2026-11-28 재검증 — 이전 표 판정 갱신

위 표는 이전 작업 시점의 추적 기록이다. H01/H02 및 H04~H15의 핵심 사용자 흐름은 `miniapp/e2e/household-v2.spec.ts`의 실제 브라우저 10개 시나리오에서 통과했다. H03은 설정 대상 가구 표시 구현을 유지하며 전체 접근성·시각적 수용 검증까지 완료했다는 의미는 아니다. H16 알림 정책은 변경하지 않았다.

H12는 초대 무효화 사유를 보존하고 유형 변경 안내를 제공한다. H14는 사용자별 요청 번호와 영수증 조회, 같은 요청의 안전한 재시도 및 재시작 복구를 구현했다. 완료 화면은 이전 가구 조회와 분리하여 H10의 탈퇴 후 404에도 유지된다. 다른 가구 소속, 원래 물품·초대 유지도 실제 API로 확인했다.

실행 증거와 한계는 [1인가구 적용 검증](./15-household-v2-verification.md)에 기록한다. 로컬 미커밋 변경이며 기존 앱 호환성, main 브랜치 DB 구성 통합, 운영 토스 인증·출시는 별도 확인이 필요하다. Linear/FSD 전체 Done을 의미하지 않는다.
