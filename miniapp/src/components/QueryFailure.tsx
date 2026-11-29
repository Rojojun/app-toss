import { Button } from "./DesignControls";
export function QueryFailure({ title, onRetry, onHome, onSpaces }: { title: string; onRetry: () => void; onHome?: () => void; onSpaces?: () => void }) {
  return <div className="settings-page query-failure"><main className="settings-content">
    <h1 className="settings-title" role="alert">{title}</h1>
    <p className="settings-description">연결 상태를 확인하고 다시 시도해 주세요.</p>
    <div className="settings-notice"><strong>정보를 다시 확인해요</strong><p>조회하지 못한 상태예요. 정보가 없다는 뜻은 아니에요.</p></div>
  </main><footer className="settings-actions">
    <Button display="block" onClick={onRetry}>다시 불러오기</Button>
    {onHome && <Button display="block" variant="weak" onClick={onHome}>내 공간으로</Button>}
    {onSpaces && <Button display="block" variant="weak" onClick={onSpaces}>다른 공간 선택</Button>}
  </footer></div>;
}
