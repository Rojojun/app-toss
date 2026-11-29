import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, TextField } from "../components/DesignControls";
import { createHousehold, getMe } from "../api/endpoints";
import { isApiError } from "../api/client";
import type { HouseholdType, Me } from "../api/types";
import { selectHousehold } from "../hooks";
import { AppIcon } from "../components/AppIcon";
import { useSession } from "../session";

type Draft = { name: string; nickname: string; householdType: HouseholdType | null };
function readDraft(key: string): Draft {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Draft> | null;
    return {
      name: typeof value?.name === "string" ? value.name.slice(0, 100) : "",
      nickname: typeof value?.nickname === "string" ? value.nickname.slice(0, 20) : "",
      householdType: value?.householdType === "SINGLE" || value?.householdType === "FAMILY" ? value.householdType : null,
    };
  } catch {
    return { name: "", nickname: "", householdType: null };
  }
}

export function CreateHouseholdPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useSession();
  const draftKey = `salim.createHousehold.${session.status === "ready" ? session.userId : ""}`;
  const pendingKey = `${draftKey}.pending`;
  const [unconfirmed, setUnconfirmed] = useState(() => {
    try { return localStorage.getItem(pendingKey) !== null; } catch { return false; }
  });
  const [spaces, setSpaces] = useState<Me | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const [draft, setDraft] = useState(() => readDraft(draftKey));
  const [step, setStep] = useState<"type" | "details">(() => draft.householdType ? "details" : "type");
  const submitting = useRef(false);

  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify(draft)); } catch { /* 저장 불가 시 현재 화면에서만 유지 */ }
  }, [draftKey, draft]);

  const create = useMutation({
    mutationFn: () => {
      if (!draft.householdType) throw new Error("가구 유형을 선택해 주세요.");
      if (unconfirmed) throw new Error("이전 생성 결과를 먼저 확인해 주세요.");
      localStorage.setItem(pendingKey, "pending");
      setUnconfirmed(true);
      return createHousehold({ name: draft.name.trim(), nickname: draft.nickname.trim(), householdType: draft.householdType });
    },
    onSuccess: async (household) => {
      try { localStorage.removeItem(draftKey); localStorage.removeItem(pendingKey); } catch { /* 저장소 미지원 */ }
      queryClient.setQueryData(["household", household.id], household);
      selectHousehold(household.id);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      navigate("/items", { replace: true });
    },
    onError: error => {
      if (isApiError(error) && error.status >= 400 && error.status < 500) {
        try { localStorage.removeItem(pendingKey); } catch { /* 기존 요청을 유지해 중복 생성을 막는다. */ }
        setUnconfirmed(false);
      }
    },
    onSettled: () => { submitting.current = false; },
  });

  if (unconfirmed && !create.isPending) return <div className="settings-page">
    <main className="settings-content">
      <h1 className="settings-title">공간이 만들어졌는지<br />먼저 확인해 주세요</h1>
      <p role="alert">연결이 끊겨 생성 결과를 확인하지 못했어요. 중복 생성을 막기 위해 새로 만들지 않고 내 공간을 확인해요.</p>
      {checkFailed && <p role="alert">내 공간을 불러오지 못했어요. 다시 확인해 주세요.</p>}
      {spaces?.households.length === 0 && <p>아직 확인되는 공간이 없어요. 요청이 처리 중일 수 있으니 잠시 후 다시 확인해 주세요.</p>}
      {spaces?.households.map(space => <Button key={space.id} display="block" variant="weak" onClick={() => {
        queryClient.setQueryData(["me"], spaces); selectHousehold(space.id);
        try { localStorage.removeItem(pendingKey); } catch { /* 재조회 안내를 유지 */ }
        navigate("/items", { replace: true });
      }}>{space.name} 열기</Button>)}
    </main>
    <footer className="settings-actions"><Button display="block" disabled={checking} loading={checking} onClick={async () => {
      setChecking(true); setCheckFailed(false);
      try { setSpaces(await getMe()); } catch { setCheckFailed(true); }
      finally { setChecking(false); }
    }}>내 공간 다시 확인</Button></footer>
  </div>;

  if (step === "type") return (
    <div className="settings-page">
      <main className="settings-content onboarding-content">
      <span className="settings-badge">처음 시작하기</span>
      <header className="settings-heading"><h1 className="settings-title">누구와 함께<br />살림을 관리하나요?</h1>
      <p className="settings-description">나에게 맞는 가구 유형을 선택해 주세요.<br />나중에 설정에서 바꿀 수 있어요.</p></header>
      <div className="settings-section" role="group" aria-label="가구 유형 선택">
        {([
          ["SINGLE", "1인가구", "나만의 공간에서 혼자 관리해요"],
          ["FAMILY", "다인가구", "가족이나 동거인과 함께 관리해요"],
        ] as const).map(([type, title, description]) => (
          <button type="button" className="settings-option" key={type}
            aria-pressed={draft.householdType === type}
            onClick={() => setDraft({ ...draft, householdType: type })}>
            <span className="settings-option-copy"><strong>{title}</strong><span>{description}</span></span><AppIcon name={draft.householdType === type ? "circleDot" : "circle"} size={22} />
          </button>
        ))}
      </div>
      </main>
      <footer className="settings-actions"><Button display="block" disabled={!draft.householdType} onClick={() => setStep("details")}>다음</Button>
      <p className="settings-caption onboarding-invite">초대 코드가 있나요? <button type="button" className="text-link" onClick={() => navigate("/join")}>초대로 참여하기</button></p></footer>
    </div>
  );

  return (
    <div className="settings-page">
      <nav className="settings-navigation">
        <button type="button" className="settings-back" aria-label="뒤로" disabled={create.isPending} onClick={() => setStep("type")}><AppIcon name="chevronLeft" /></button>
      </nav>
      <main className="settings-content">
      <header className="settings-heading"><h1 className="settings-title">내 살림 공간의<br />이름을 지어주세요</h1>
      <p className="settings-description">선택한 유형 · <span className="settings-badge">{draft.householdType === "SINGLE" ? "1인가구" : "다인가구"}</span></p></header>
      <div className="stack">
        <TextField variant="box" label="공간 이름" aria-label="공간 이름" labelOption="sustain" placeholder={draft.householdType === "SINGLE" ? "예시) 나의 살림" : "예시) 우리집"}
          value={draft.name} maxLength={100} disabled={create.isPending} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        <TextField
          variant="box"
          label="이 공간에서 쓸 내 이름"
          aria-label="이 공간에서 쓸 내 이름"
          labelOption="sustain"
          placeholder="예시) 나"
          value={draft.nickname}
          maxLength={20}
          disabled={create.isPending}
          hasError={create.isError}
          help={create.isError ? (isApiError(create.error) ? create.error.message : "만들지 못했어요. 다시 시도해 주세요.") : "멤버들에게 이 이름으로 보여요."}
          onChange={(e) => setDraft({ ...draft, nickname: e.target.value })}
        />
      </div>
      <div className="settings-notice"><strong>{draft.householdType === "SINGLE" ? "혼자 관리하는 공간이에요" : "함께 관리하는 공간이에요"}</strong><p>{draft.householdType === "SINGLE" ? "누군가를 초대하려면 다인가구로 변경해 주세요." : "공간을 만든 뒤 가족이나 동거인을 초대할 수 있어요."}</p></div>
      </main>
      <footer className="settings-actions"><Button display="block" disabled={!draft.householdType || !draft.name.trim() || !draft.nickname.trim() || create.isPending} loading={create.isPending} onClick={() => {
        if (submitting.current) return;
        submitting.current = true;
        create.mutate();
      }}>
        {draft.householdType === "FAMILY" ? "우리집 시작하기" : "내 살림 시작하기"}
      </Button><Button display="block" variant="weak" disabled={create.isPending} onClick={() => setStep("type")}>유형 다시 고르기</Button></footer>
    </div>
  );
}
