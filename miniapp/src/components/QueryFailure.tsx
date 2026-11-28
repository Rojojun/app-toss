import { Button } from "@toss/tds-mobile";

export function QueryFailure({ title, onRetry, onHome, onSpaces }: { title: string; onRetry: () => void; onHome?: () => void; onSpaces?: () => void }) {
  return <div className="center"><p role="alert">{title}</p><p>연결 상태를 확인하고 다시 시도해 주세요.</p>
    <Button onClick={onRetry}>다시 불러오기</Button>
    {onHome && <Button variant="weak" onClick={onHome}>내 공간으로</Button>}
    {onSpaces && <Button variant="weak" onClick={onSpaces}>다른 공간 선택</Button>}
  </div>;
}
