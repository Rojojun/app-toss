# 미니앱 자동 업로드

`.ait`가 앱인토스 번들 확장자다. `.github/workflows/deploy-miniapp.yml`은 main의 `ci`가 성공하면 **그 CI가 검사한 커밋**을 빌드하여 토스 콘솔로 자동 업로드한다. PR에서는 업로드하지 않는다. 이전의 미니앱 콘솔 수동 업로드 안내를 대체한다.

## 최초 설정

1. 앱인토스 콘솔 → 워크스페이스 → 키에서 `salim-link`에 접근 가능한 API 키를 발급한다.
2. GitHub 저장소 Settings → Secrets and variables → Actions → New repository secret에 `APPS_IN_TOSS_API_KEY`로 등록한다. 키를 코드·이슈·대화에 붙여 넣지 않는다.
3. 이 workflow가 main에 병합되고 main CI가 성공하면 업로드가 시작된다.

앱 이름은 `salim-link`, API는 `https://api.me-rojojun.dev/api/v1`로 고정한다. 백엔드 배포의 `prod-back` 흐름과 별개이며 백엔드 변경이 있다면 해당 API가 먼저 준비되어야 한다.

## 동작과 결과

- 서버·프론트·브라우저 검증이 포함된 main push CI의 성공을 확인한다. 수동 실행도 동일 커밋의 성공한 main CI가 필요하다.
- `npm ci`로 잠금 버전 SDK를 설치하고 `npm run build`로 번들을 만든다. PR CI에서도 `.ait` 빌드와 업로드 스크립트의 실패/결과 처리 검사를 실행한다.
- 정확히 `salim-link.ait` 파일을 `ait deploy --location`으로 지정한다. 키 누락 시 대화형 CLI를 실행하지 않고 실패한다. 키는 업로드 단계에만 주입한다.
- Actions artifact에 번들과 SHA-256을 30일 보관한다. 업로드 성공 시 Summary에 토스 테스트 스킴을 남기고 `deployment-result.json`을 별도 artifact로 저장한다.
- 업로드는 동시에 하나씩 실행하며 진행 중인 업로드를 자동 취소하지 않는다. API 실패를 성공으로 숨기거나 중복 업로드가 될 수 있는 자동 재시도를 하지 않는다.
- `Upload miniapp to Apps in Toss` → Run workflow에서 main을 선택하면 재업로드할 수 있다. 브랜치 선택이 main이 아니면 실행을 건너뛴다. 같은 커밋의 수동 재실행도 새 번들을 업로드할 수 있다.

키 오류/만료는 Secret을 갱신한 뒤 재실행한다. 응답 유실이나 테스트 스킴 누락은 업로드 완료 여부를 콘솔에서 먼저 확인한다.

## 자동화 범위

CLI 업로드는 테스트 스킴 발급까지다. 실제 토스에서 확인한 뒤 콘솔에서 검토 요청 → 승인 → 출시를 진행한다. 업로드 성공이 최종 사용자 대상 출시나 전체 디자인 승인 완료를 의미하지 않는다.

공식 근거: [미니앱 테스트·CI/CD](https://developers-apps-in-toss.toss.im/guide/operation/toss.md), [버전 관리·출시](https://developers-apps-in-toss.toss.im/guide/operation/deploy.md). SDK 3.7.0에 설치된 `ait deploy --help`에서 `--location`, `--api-key`, `--scheme-only`, `-m`을 확인했다.
