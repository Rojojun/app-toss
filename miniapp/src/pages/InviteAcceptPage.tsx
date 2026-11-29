import { BottomCTA } from "../components/BottomCTA";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button, TextField, Result } from "../components/DesignControls";
import { acceptInvitation, getMe, previewInvitation } from "../api/endpoints";
import { LogoMark } from "../components/CategoryIcon";
import { selectHousehold } from "../hooks";
import { AppIcon } from "../components/AppIcon";
import { isApiError } from "../api/client";
import { useSession } from "../session";

const ClockFigure = (
  <AppIcon name="clock" size={56} />
);

export function InviteAcceptPage({ token }: { readonly token: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [nickname, setNickname] = useState("");
  const session = useSession();
  const actor = session.status === "ready" ? session.userId : null;
  const preview = useQuery({ queryKey: ["invitation", token, actor], queryFn: () => previewInvitation(token) });
  const memberHouseholdId = preview.data?.alreadyMember ? preview.data.householdId : null;
  const membership = useQuery({ queryKey: ["invitation-membership", token, actor], queryFn: getMe, enabled: Boolean(memberHouseholdId) });
  useEffect(() => {
    if (memberHouseholdId && membership.data?.households.some(h => h.id === memberHouseholdId)) {
      queryClient.setQueryData(["me"], membership.data);
      selectHousehold(memberHouseholdId);
      navigate("/items", { replace: true });
    }
  }, [memberHouseholdId, membership.data, navigate, queryClient]);

  const accept = useMutation({
    mutationFn: () => acceptInvitation(token, nickname.trim()),
    onSuccess: async ({ householdId }) => {
      selectHousehold(householdId);
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      navigate("/items", { replace: true });
    },
    onError: () => { void preview.refetch(); },
  });

  if (preview.isPending) return <div className="page" />;

  if (memberHouseholdId) return <Result
    title={membership.isError ? "내 공간을 확인하지 못했어요" : membership.isSuccess && !membership.data.households.some(h => h.id === memberHouseholdId) ? "공간 참여 정보를 다시 확인해 주세요" : "이미 함께하는 공간이에요"}
    description="기존 참여 정보로 공간을 확인해요. 초대는 다시 사용하지 않아요."
    button={<button type="button" className="text-link" onClick={() => { void membership.refetch(); void preview.refetch(); }}>다시 확인</button>}
  />;

  if (preview.isError && (!isApiError(preview.error) || preview.error.status >= 500 || preview.error.status === 0)) return <Result
    title="초대를 확인하지 못했어요"
    description="연결 상태를 확인하고 다시 시도해 주세요."
    button={<button type="button" className="text-link" onClick={() => void preview.refetch()}>다시 확인하기</button>}
  />;

  if (preview.isError || !preview.data.available)
    return (
      <Result
        figure={ClockFigure}
        title={preview.isError && isApiError(preview.error) && preview.error.status === 404 ? "초대 링크를 찾을 수 없어요" : preview.data?.reason === "HOUSEHOLD_TYPE_CHANGED" ? "가구 설정이 바뀌어 초대가 만료됐어요" : "초대 링크가 더 이상 쓸 수 없어요"}
        description="초대한 사람에게 새 링크를 받아 주세요."
        button={<div className="stack">
          {preview.isError && isApiError(preview.error) && preview.error.status === 404 && <button type="button" className="text-link" onClick={() => navigate("/join", { replace: true })}>링크 다시 입력</button>}
          <BottomCTA.Single fixed onClick={() => navigate("/", { replace: true })}>내 공간으로</BottomCTA.Single>
        </div>}
      />
    );

  return <div className="settings-page">
    <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="뒤로" disabled={accept.isPending} onClick={() => navigate("/join")}><AppIcon name="chevronLeft" /></button></nav>
    <main className="settings-content">
      <header className="settings-heading"><h1 className="settings-title">{preview.data.householdName}에<br />초대받았어요</h1><p className="settings-description">참여하면 물품과 남은 수량을 함께 볼 수 있어요.</p></header>
      <TextField variant="box" label="이 공간에서 쓸 내 이름" aria-label="이 공간에서 쓸 내 이름" value={nickname} maxLength={20} placeholder="예시) 나" disabled={accept.isPending} hasError={accept.isError} help={accept.isError ? "참여하지 못했어요. 다시 시도해 주세요." : undefined} onChange={e => setNickname(e.target.value)} />
      <div className="settings-notice"><strong>참여하기를 누르면 함께 관리해요</strong><p>링크를 확인하는 동안에는 아직 구성원이 아니에요.</p></div>
    </main>
    <footer className="settings-actions"><Button display="block" disabled={!nickname.trim() || accept.isPending} loading={accept.isPending} onClick={() => accept.mutate()}>참여하기</Button><Button display="block" variant="weak" disabled={accept.isPending} onClick={() => navigate("/", { replace: true })}>나중에</Button></footer>
  </div>;
}
