# 살림잇다 기획·디자인 보완 v3

최신 반영: 로컬 Penpot **07 · 전체 화면 · 편집과 프로토타입**의 75개 네이티브 보드, 08의 공통 에셋, 09의 접근성 보완 16개 보드. 상세 범위와 검증 제한은 [전체 디자인 인계](../../../docs/14-full-design-delivery.md)를 따른다. 아래 11월 24일 기록은 이전 SVG 검토본이다.

남은 접근성 4개와 테마 검증까지 마쳤다. 전체 75개 기본 화면·16개 접근성 보완안의 문구와 197개 클릭 영역을 대조했고, 최종 PNG는 `qa/`, 검증 기록은 `penpot-checkpoint.json`에 있다.

네이티브 반영 원본은 `penpot-native.js`, 확인 코드는 `penpot-verify.js`다. `generate-accessibility.mjs`는 320px/200% 글자의 줄바꿈·세로 배치 명세 `accessibility.json`을 생성한다. 접근성 보완 보드는 실기기 테스트 결과가 아니다. `penpot-import.js`는 이전의 미검증 그룹별 가져오기 시안으로, 새 반영에는 사용하지 않는다.

기존 v1/v2, 사용자 확정 정책, 실제 화면, API 계약과 Linear를 대조한 **검토본**이다. 새 제품 정책을 승인한 것이 아니다.

- `index.html`: 전체 화면과 버튼 이동을 확인하는 로컬 검토판.
- `catalog.mjs`: 화면 문구·분기·상태·근거·이슈의 원본.
- `generate.mjs`: 카탈로그에서 편집 가능한 SVG·HTML·Penpot용 도형 명세 생성.
- `screens.json`: 로컬 Penpot용 명세. 텍스트/사각형/Lucide 벡터를 분리해 저장.
- `screens/*.svg`: 화면별 벡터. 래스터 스크린샷으로 대체하지 않는다.
- `penpot-import.js`: 인증된 로컬 Penpot MCP에서 실행하는 가져오기 함수. 그룹 A–F별 전용 페이지·네이티브 보드를 생성하고 기존 파일의 다른 작업은 삭제하지 않는다.

생성: 저장소 루트에서 `node miniapp/design/planning-v3/generate.mjs`. 기존 miniapp 의존성의 React/Lucide를 사용한다. 모든 대상 링크·원문 파일·본문/CTA 겹침을 검사하며 문제가 있으면 실패한다. 정적 검사와 실제 렌더링 확인은 별도다.

상태: 기존 요구사항 / 누락 상태 보완 / 검토 제안 / 계약 필요 / 정책 미정. 주황·빨강 표시는 구현·정책 검토가 남았다는 뜻이며 실제 앱에 그 문구를 표시하라는 뜻이 아니다. F01/F02/F04는 기획 검토 보드다.

Penpot 대상은 **http://localhost:9001**이다. 클라우드에 올리지 않는다. 먼저 사용자가 로컬 계정으로 로그인하고 디자인 파일의 MCP 연결을 활성화해야 한다. MCP 도구가 인증된 뒤 `screens.json`을 `storage.salimManifest`에 넣고 `penpot-import.js`를 실행한다. `await storage.importSalimGroup('A')`부터 그룹별로 호출하며 결과의 overflow가 비어 있는지 확인한다. 한글 글꼴 Noto Sans KR가 필요하다.

페이지 안 연결은 `storage.linkSalimPage('A')`로 생성한다. 다른 페이지로의 흐름은 `screens.json`과 HTML에 기록한다. 텍스트는 Penpot Text, 면은 Rectangle, 아이콘은 Lucide SVG 그룹이다. 생성 후 대표 보드를 PNG로 내보내 글꼴·줄바꿈·상태·CTA를 확인하고, 실제 파일/페이지 URL을 기록한 뒤에만 업로드 완료라고 보고한다.

기획 보완 내역·미결정 정책·구현 차이: `docs/12-product-design-audit.md`. UI/UX 규칙: `design/ui.md`, `design/ux.md`.

## 실제 반영 · 2026-11-24

[로컬 Penpot 파일](http://localhost:9001/#/workspace?team-id=934cdabb-a8c7-815d-8008-e91bed85d3f9&file-id=626bde7d-5298-80ba-8008-fe91d7550b0f&page-id=626bde7d-5298-80ba-8008-fe91d755bb92)의 6개 페이지에 총 63개 화면을 반영했다. MCP 인증 오류 때문에 실제 반영은 편집기의 SVG 가져오기를 사용했다. `penpot-import.js`의 네이티브 변환은 아직 실행·검증하지 않았다.

`generate.mjs`는 Python 표준 라이브러리의 `assemble_penpot.py`도 호출해 `penpot-A.svg`부터 `penpot-F.svg`까지 만든다. 중첩 viewport를 transform으로 바꿔 가져오기 좌표를 보존한다. SVG 내부 이미지가 보존되지 않는 환경에서는 A01의 로고를 기존 `../icons/logo-600.png`로 추가한다. A 페이지의 섹션 그룹 좌표가 (0,0)일 때 로고는 (633,382), 크기는 96×96이다.

반영 결과는 화면별 하위 그룹을 가진 SVG 벡터이며 컴포넌트·변수 바인딩·Penpot 프로토타입까지 완료한 것은 아니다. 자세한 검증과 남은 작업은 `docs/13-penpot-review-handoff.md`를 따른다.

네이티브 재반영 시 색상 토큰은 기본 `applyToken(token)` 적용을 사용한다. 테마 전환은 `toggleActive()`로 수행하고 실제 활성 상태를 확인한다. 클릭용 투명 도형은 색상 알파와 별도로 `salim.opacity.hotspot`(0)에 바인딩한다. 작은 화면 헤더와 Lucide 아이콘의 SVG 가져오기 차이는 `repairSalimDots`, `repairSalimQuantityIcons`, `repairSalimNarrowHeaders`에서 보완한다.
