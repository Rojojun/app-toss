import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button, TextField } from "../components/DesignControls";
import { executeHouseholdChange, getHouseholdChange, renameHousehold } from "../api/endpoints";
import { isApiError } from "../api/client";
import type { HouseholdChangeRequest, HouseholdChangeResult, HouseholdDetail, HouseholdType, Me } from "../api/types";
import { selectHousehold, useHousehold } from "../hooks";
import { AppIcon } from "../components/AppIcon";
import { useSession } from "../session";
import { readHouseholdChange, saveHouseholdChange, clearHouseholdChange, validateHouseholdChange, type SavedHouseholdChange } from "../lib/household-change";

export function SettingsPage() {
  const { householdId } = useParams();
  const session = useSession();
  if (session.status !== "ready" || !householdId) return <div className="center">설정을 불러오고 있어요.</div>;
  return <SettingsController key={`${session.userId}:${householdId}`} userId={session.userId} id={householdId} />;
}

function SettingsController({ userId, id }: { userId: string; id: string }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const [initial] = useState(() => {
    try { return { saved: readHouseholdChange(userId, id), error: false }; }
    catch { return { saved: null, error: true }; }
  });
  const [saved, setSaved] = useState<SavedHouseholdChange | null>(initial.saved);
  const [completed, setCompleted] = useState<HouseholdChangeResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initial.error ? "저장된 변경 정보를 확인하지 못했어요. 새 변경 전에 내 공간을 확인해 주세요." : "");
  const [canRetry, setCanRetry] = useState(false);
  const sending = useRef(false);
  const mounted = useRef(true);
  const resumed = useRef(false);
  const query = useHousehold(id, !saved && !completed && !initial.error);

  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  function finish(attempt: SavedHouseholdChange, response: HouseholdChangeResult) {
    const result = validateHouseholdChange(attempt, response);
    if (!mounted.current) return;
    // Completion is owned above the source query: its 404 cannot unmount this receipt.
    setCompleted(result);
    setError("");
    client.setQueryData<Me>(["me"], me => me ? { ...me, households: [
      ...me.households.filter(h => h.id !== result.householdId && (!result.departed || h.id !== result.sourceHouseholdId)),
      { id: result.householdId, name: result.householdName, householdType: result.householdType, myRole: result.myRole },
    ] } : me);
    if (result.departed) {
      client.removeQueries({ queryKey: ["items", result.sourceHouseholdId] });
      client.removeQueries({ queryKey: ["stock-changes", result.sourceHouseholdId] });
      client.removeQueries({ queryKey: ["household", result.sourceHouseholdId], exact: true });
    } else void client.invalidateQueries({ queryKey: ["household", result.householdId], exact: true });
    selectHousehold(result.householdId);
    void client.invalidateQueries({ queryKey: ["me"] });
  }

  async function perform(attempt: SavedHouseholdChange, send: boolean) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setCanRetry(false);
    setError("");
    try {
      const response = send ? await executeHouseholdChange(attempt.requestId, attempt.request) : await getHouseholdChange(attempt.requestId);
      finish(attempt, response);
    } catch (failure) {
      if (!mounted.current) return;
      const definitive = send && isApiError(failure) && failure.status >= 400 && failure.status < 500 && failure.code !== "IDEMPOTENCY_CONFLICT";
      if (definitive) {
        try { clearHouseholdChange(userId, id, attempt.requestId); } catch { /* Safe to recover the same receipt later. */ }
        setSaved(null);
        setError(`${failure.message} 최신 가구와 구성원을 확인하고 다시 선택해 주세요.`);
        void client.invalidateQueries({ queryKey: ["household", id], exact: true });
      } else {
        setCanRetry(!send && isApiError(failure) && failure.status === 404);
        setError(!send && isApiError(failure) && failure.status === 404
          ? "아직 확인된 결과가 없어요. 처리 중일 수 있어요. 같은 요청 번호로 다시 시도해도 새 공간은 중복 생성되지 않아요."
          : "처리 결과를 확인하지 못했어요. 변경이 완료됐을 수 있어요. 새 요청을 보내지 말고 결과를 다시 확인해 주세요.");
      }
    } finally {
      sending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  useEffect(() => {
    if (!resumed.current && initial.saved) { resumed.current = true; void perform(initial.saved, false); }
  }, [initial]);

  async function begin(request: HouseholdChangeRequest) {
    if (sending.current || saved || initial.error) return;
    const attempt = { requestId: crypto.randomUUID(), request };
    try { saveHouseholdChange(userId, attempt); }
    catch { setError("변경 정보를 기기에 저장하지 못했어요. 저장 공간을 확인한 뒤 다시 시도해 주세요. 아직 변경하지 않았어요."); return; }
    setSaved(attempt);
    await perform(attempt, true);
  }

  if (completed) return <ChangeComplete result={completed} onOpen={path => {
    try { clearHouseholdChange(userId, id, completed.requestId); } catch { /* The receipt remains safe to read again. */ }
    navigate(path, { replace: true });
  }} />;
  if (saved) return <div className="settings-page"><main className="settings-content">
    <h1 className="settings-title">변경 결과를<br />확인하고 있어요</h1>
    <p className="settings-description">요청을 기억하고 있어요. 앱을 다시 열어도 같은 변경 결과를 확인해요.</p>
    {error && <div className="settings-notice settings-warning" role="alert">{error}</div>}
  </main><footer className="settings-actions">
    <Button display="block" loading={busy} disabled={busy} onClick={() => void perform(saved, false)}>결과 다시 확인</Button>
    {canRetry && <Button display="block" variant="weak" disabled={busy} onClick={() => void perform(saved, true)}>같은 요청으로 다시 시도</Button>}
    <Button display="block" variant="weak" onClick={() => navigate("/items")}>내 공간 목록 보기</Button>
  </footer></div>;
  if (initial.error) return <div className="center"><p role="alert">{error}</p><Button onClick={() => navigate("/items")}>내 공간 확인</Button></div>;
  if (query.isError) return <div className="center"><p role="alert">가구 정보를 확인하지 못했어요.</p><Button onClick={() => void query.refetch()}>다시 확인</Button><Button variant="weak" onClick={() => navigate("/items")}>내 공간으로</Button></div>;
  if (!query.data) return <div className="center">가구 정보를 불러오고 있어요.</div>;
  return <>{error && <div className="settings-notice settings-warning" role="alert">{error}</div>}<SettingsFlow detail={query.data} onSubmit={begin} /></>;
}

function ChangeComplete({ result, onOpen }: { result: HouseholdChangeResult; onOpen: (path: string) => void }) {
  return <div className="settings-page settings-complete"><main className="settings-content">
    <h1 className="settings-title">{result.departed ? <>나만의 살림 공간이<br />준비됐어요</> : result.householdType === "SINGLE" ? <>관리 방식이<br />바뀌었어요</> : <>함께 관리할<br />준비가 됐어요</>}</h1>
    <p className="settings-description">{result.departed ? <>{result.recipientNickname ? `${result.recipientNickname}님에게 가구장을 양도했어요.` : "기존 가구에서 나왔어요."}</> : "기존 물품과 기록은 그대로예요."}</p>
    <div className="settings-notice settings-preserved"><strong>{result.householdName} · {result.householdType === "SINGLE" ? "1인가구" : "다인가구"}</strong><p>{result.departed ? "물품 없이 시작하는 새 공간이에요." : result.householdType === "SINGLE" ? "같은 공간에서 계속 관리해요. 새 공간을 만든 것이 아니에요." : "지금 초대하거나 나중에 초대할 수 있어요."}</p></div>
    {result.departed && <div className="settings-notice settings-preserved"><strong>기존 가구는 그대로예요</strong><p>남은 구성원의 물품·기록·초대 코드는 유지돼요. 다른 공간의 소속도 바뀌지 않아요.</p></div>}
  </main><footer className="settings-actions"><Button display="block" onClick={() => onOpen("/items")}>내 살림 보러 가기</Button>
    {result.householdType === "FAMILY" && <Button display="block" variant="weak" onClick={() => onOpen("/invite")}>구성원 초대하기</Button>}
  </footer></div>;
}

function SettingsFlow({ detail, onSubmit }: { readonly detail: HouseholdDetail; onSubmit: (request: HouseholdChangeRequest) => Promise<void> }) {
  const navigate = useNavigate();
  const client = useQueryClient();
  const session = useSession();
  const [step, setStep] = useState<"settings" | "type" | "transfer" | "review">("settings");
  const [selected, setSelected] = useState<HouseholdType>(detail.householdType);
  const [target, setTarget] = useState("");
  const name = "나의 살림";
  const nickname = detail.myNickname;
  const [editingName, setEditingName] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const owner = detail.myRole === "OWNER";
  const split = detail.householdType === "FAMILY" && selected === "SINGLE" && detail.members.length > 1;
  const others = detail.members.filter(member => session.status === "ready" && member.userId !== session.userId);
  const chosen = others.find(member => member.userId === target);
  const allowed = selected !== detail.householdType && (owner || split);
  const submit = () => {
    if (busy || !allowed || (split && (!name.trim() || !nickname.trim() || (owner && !chosen)))) return;
    void onSubmit(split
      ? { householdId: detail.id, kind: "START_SINGLE", name: name.trim(), nickname: nickname.trim(), newOwnerUserId: owner ? target : null }
      : { householdId: detail.id, kind: "CHANGE_TYPE", householdType: selected });
  };

  if (editingName) return <RenameHouseholdForm detail={detail} onClose={() => setEditingName(false)} />;

  return <div className={`settings-page ${step === "settings" ? "settings-overview" : step === "review" ? "settings-review" : ""}`}>
    <nav className="settings-navigation" aria-label="설정 탐색"><button type="button" className="settings-back" aria-label="뒤로" disabled={busy} onClick={() => {
      if (step === "settings") navigate("/items");
      else { setStep(step === "review" && split && owner ? "transfer" : step === "type" ? "settings" : "type"); }
    }}><AppIcon name="chevronLeft" /></button></nav>
    <main className="settings-content">
      <header className="settings-heading">
        <h1 className="settings-title">{step === "settings" ? "내 설정" : step === "transfer" ? <>누구에게 {detail.name}을<br />맡길까요?</> : step === "review" ? split ? <>{detail.name}을 나와<br />1인가구를 시작할까요?</> : `${selected === "SINGLE" ? "1인가구" : "다인가구"}로 변경할까요?` : <>어떻게 살림을<br />관리할까요?</>}</h1>
        <p className="settings-description">{step === "settings" ? "현재 공간을 확인하고 변경해 주세요." : step === "transfer" ? <>선택한 구성원이 새 가구장이 돼요.<br />다른 구성원은 그대로 남아요.</> : step === "review" ? "아직 변경되지 않았어요." : <>현재 가구 · <strong>{detail.name}</strong></>}</p>
      </header>
      {error && <div className="settings-notice settings-warning" role="alert"><p>{error}</p></div>}
      {step === "settings" && <section aria-label="현재 가구">
        <h2 className="settings-label">현재 가구</h2>
        <div className="settings-household"><strong>{detail.name}</strong><span>{detail.householdType === "SINGLE" ? "1인가구" : "다인가구"} · {owner ? "가구장" : "구성원"}</span></div>
        <div className="settings-menu">
          <span className="settings-menu-row"><strong>가구 유형</strong><span>{detail.householdType === "SINGLE" ? "1인가구" : "다인가구"} <AppIcon name="chevronRight" size={18} /></span></span>
          </div>
        <dl className="settings-details"><div><dt>구성원</dt><dd>{detail.members.length}명</dd></div></dl>
        <button type="button" className="settings-name-row" disabled={!owner || busy} onClick={() => { setEditingName(true); }}><span>공간 이름</span><span>{detail.name}{owner && <AppIcon name="pencil" size={18} />}</span></button>

      </section>}
      {step === "type" && <section className="settings-section" aria-label="가구 유형 선택">
        {(["SINGLE", "FAMILY"] as const).map(type => <button type="button" className="settings-option" key={type} aria-pressed={selected === type} onClick={() => { setSelected(type); setTarget(""); }}>
          <span className="settings-option-copy"><strong>{type === "SINGLE" ? "1인가구" : "다인가구"}</strong><span>{type === "SINGLE" ? "나만의 공간에서 혼자 관리해요" : "가족이나 동거인과 함께 관리해요"}</span></span><AppIcon name={selected === type ? "circleDot" : "circle"} size={22} />
        </button>)}
        {split && <div className="settings-notice"><p>기존 가구에서 나와 새 1인가구를 만들어요.</p><p>{owner ? "다른 구성원에게 가구장을 양도해야 해요." : "기존 물품과 기록은 가져오지 않아요."}</p><p>기존 가구의 초대 코드는 유지돼요.</p></div>}
        {!owner && !split && <p className="settings-description">기존 가구의 유형 변경은 가구장만 할 수 있어요.</p>}
      </section>}
      {step === "transfer" && <section className="settings-section" aria-label="양도 대상 선택">
        {others.map(member => <button type="button" className="settings-option" key={member.userId} aria-pressed={target === member.userId} onClick={() => setTarget(member.userId)}>
          <span className="settings-avatar" aria-hidden="true">{member.nickname.slice(0, 1)}</span><span className="settings-option-copy"><strong>{member.nickname}</strong><span>{detail.name} 구성원</span></span><AppIcon name={target === member.userId ? "circleDot" : "circle"} size={22} />
        </button>)}
        <div className="settings-notice"><p>상대의 수락 없이 최종 확인 즉시 양도돼요.</p><p>물품과 변경 기록은 기존 가구에 남아요.</p></div>
      </section>}
      {step === "review" && <section className="settings-section" aria-label="변경 내용 확인">
        <dl className="settings-summary">
          {split ? <>
            {owner && <div><dt>새 가구장</dt><dd>{chosen?.nickname ?? "구성원을 다시 선택해 주세요"}</dd></div>}
            <div><dt>내 소속</dt><dd>빈 새 1인가구</dd></div>
            <div><dt>기존 물품·기록</dt><dd>기존 가구에 유지</dd></div>

          </> : <><div><dt>가구 유형</dt><dd>{selected === "SINGLE" ? "1인가구" : "다인가구"}로 변경</dd></div><div><dt>물품·기록</dt><dd>그대로 유지</dd></div></>}
        </dl>
        <div className={`settings-notice ${split ? "settings-preserved" : "settings-warning"}`}>
          <strong>{split ? "기존 가구는 그대로예요" : "기존 초대 코드가 모두 파기돼요"}</strong>
          <p>{split ? "남은 구성원의 물품·기록·초대 코드는 유지돼요. 다른 공간의 소속도 바뀌지 않아요." : "이미 공유한 코드도 더 이상 사용할 수 없어요."}</p>

        </div>

      </section>}
    </main>
    {step === "settings" && !editingName && <footer className="settings-actions">
      <Button display="block" onClick={() => { setSelected(detail.householdType); setTarget(""); setStep("type"); }}>가구 유형 변경</Button>
      {owner && <Button display="block" variant="weak" onClick={() => { setEditingName(true); }}>공간 이름 변경</Button>}
    </footer>}
    {step !== "settings" && <footer className="settings-actions">
      {step === "type" && <Button display="block" disabled={!allowed} onClick={() => setStep(split && owner ? "transfer" : "review")}>{selected === detail.householdType ? "현재 가구 유형이에요" : "다음"}</Button>}
      {step === "transfer" && <Button display="block" disabled={!chosen} onClick={() => setStep("review")}>선택한 구성원에게 양도하기</Button>}
      {step === "review" && <><Button display="block" loading={busy} disabled={busy || !allowed || (split && (!name.trim() || !nickname.trim() || (owner && !chosen)))} onClick={() => void submit()}>{split ? owner ? "양도하고 1인가구 시작" : "나와서 1인가구 시작" : "변경하기"}</Button>
        <Button display="block" variant="weak" disabled={busy} onClick={() => { setStep("settings"); setTarget(""); }}>취소</Button></>}
    </footer>}
  </div>;
}

function RenameHouseholdForm({ detail, onClose }: { detail: HouseholdDetail; onClose: () => void }) {
  const client = useQueryClient();
  const [value, setValue] = useState(detail.name);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return <form className="settings-page" onSubmit={async event => {
    event.preventDefault();
    if (busy || !value.trim()) return;
    setBusy(true); setFailed(false);
    try {
      const updated = await renameHousehold(detail.id, value.trim());
      client.setQueryData(["household", detail.id], updated);
      await client.invalidateQueries({ queryKey: ["me"] });
      onClose();
    } catch { setFailed(true); } finally { setBusy(false); }
  }}>
    <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="취소하고 돌아가기" disabled={busy} onClick={onClose}><AppIcon name="chevronLeft" /></button></nav>
    <main className="settings-content"><header className="settings-heading"><h1 className="settings-title">공간 이름 변경</h1><p className="settings-description">현재 공간 · {detail.name}</p></header>
      <TextField label="공간 이름" value={value} maxLength={100} disabled={busy} hasError={failed} help={failed ? "공간 이름을 변경하지 못했어요. 다시 시도해 주세요." : undefined} onChange={event => setValue(event.target.value)} />
      <div className="settings-notice"><strong>이 공간의 이름만 바뀌어요</strong><p>물품·기록·구성원과 다른 공간은 그대로 유지돼요.</p></div>
    </main><footer className="settings-actions"><Button type="submit" display="block" loading={busy} disabled={!value.trim() || busy}>저장</Button><Button display="block" variant="weak" disabled={busy} onClick={onClose}>취소</Button></footer>
  </form>;
}
