import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getTossShareLink, share } from "@apps-in-toss/web-framework";
import { Badge, ConfirmDialog, SegmentedControl, TextButton, useBottomSheet, useDialog, useToast } from "@toss/tds-mobile";
import { Button, TextField, Top, ListRow } from "../components/DesignControls";
import {
  changeNickname,
  createInvitation,
  dissolveHousehold,
  leaveHousehold,
  removeMember,
  revokeInvitation,
  transferOwnership,
} from "../api/endpoints";
import type { InvitationIssued, Member } from "../api/types";
import { APP_NAME } from "../config";
import { AppIcon } from "../components/AppIcon";
import { Avatar } from "../components/CategoryIcon";
import { formatDay } from "../lib/format";
import { useCurrentHousehold, useHousehold } from "../hooks";
import { useSession } from "../session";
import { QueryFailure } from "../components/QueryFailure";

const HOURS = [1, 24, 168] as const;
const USES = [1, 3, 5, 10] as const;
const HOUR_LABEL: Record<number, string> = { 1: "1시간", 24: "1일", 168: "7일" };

function NicknameSheet({ initial, householdName, onCancel, onSave }: { readonly initial: string; readonly householdName: string; readonly onCancel: () => void; readonly onSave: (nickname: string) => Promise<void> }) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  return <div className="settings-page">
    <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="취소하고 돌아가기" disabled={busy} onClick={onCancel}><AppIcon name="chevronLeft" /></button></nav>
    <main className="settings-content"><header className="settings-heading"><h1 className="settings-title">내 이름 바꾸기</h1><p className="settings-description">{householdName}에서 쓸 이름이에요.</p></header>
      <TextField variant="box" label="내 이름" value={value} maxLength={20} disabled={busy} hasError={error} help={error ? "이름을 저장하지 못했어요. 다시 시도해 주세요." : undefined} onChange={e => setValue(e.target.value)} />
      <div className="settings-notice"><strong>다른 공간의 이름은 그대로예요</strong><p>과거 수량 이력에는 변경 당시 이름이 남아요.</p></div>
    </main><footer className="settings-actions"><Button display="block" disabled={!value.trim() || busy} loading={busy} onClick={async () => {
      setBusy(true); setError(false);
      try { await onSave(value.trim()); } catch { setError(true); } finally { setBusy(false); }
    }}>저장</Button><Button display="block" variant="weak" disabled={busy} onClick={onCancel}>취소</Button></footer>
  </div>;
}

type MemberAction = { readonly label: string; readonly danger?: boolean; readonly onPick: () => void };

// 멤버 행의 ⋯ 를 누르면 아래에서 올라오는 행동 목록. 작은 팝업보다 누르기 쉽고 화면 위쪽 행에서도 잘리지 않는다.
function ActionSheet({ title, subtitle, actions, onCancel }: { readonly title: string; readonly subtitle: string; readonly actions: ReadonlyArray<MemberAction>; readonly onCancel: () => void }) {
  return <div className="settings-page"><nav className="settings-navigation"><button type="button" className="settings-back" aria-label="뒤로" onClick={onCancel}><AppIcon name="chevronLeft" /></button></nav>
    <main className="settings-content"><header className="settings-heading"><h1 className="settings-title">{title}</h1><p className="settings-description">{subtitle}</p></header></main>
    <footer className="settings-actions">{actions.map((action, index) => <Button key={action.label} display="block" variant={index ? "weak" : undefined} color={action.danger ? "danger" : "primary"} onClick={action.onPick}>{action.label}</Button>)}<Button display="block" variant="weak" onClick={onCancel}>닫기</Button></footer>
  </div>;
}

// 소유권을 넘길 사람을 고른다. 고른 뒤에 한 번 더 확인한다.
function TransferSheet({ members, onPick, onCancel }: { readonly members: ReadonlyArray<Member>; readonly onPick: (member: Member) => void; readonly onCancel: () => void }) {
  return (
    <div className="settings-page"><nav className="settings-navigation"><button type="button" className="settings-back" aria-label="뒤로" onClick={onCancel}><AppIcon name="chevronLeft" /></button></nav>
      <main className="salim-transfer-content"><header className="settings-heading"><h1 className="settings-title">누구에게 넘길까요?</h1><p className="settings-description">넘기면 나는 구성원이 돼요.</p></header>
      {members.map((member, index) => (
        <ListRow
          key={member.userId}
          onClick={() => onPick(member)}

          contents={<ListRow.Texts type="1RowTypeA" top={member.nickname} />}
          right={<AppIcon name="chevronRight" />}
        />
      ))}</main><footer className="settings-actions"><Button display="block" variant="weak" onClick={onCancel}>취소</Button></footer>
    </div>
  );
}

type Issued = { readonly invitation: InvitationIssued; readonly link: string | null; readonly hours: number };

// 8-a 만들기 → 8-b 완료. 만든 직후에만 전체 링크를 볼 수 있어서 같은 시트 안에서 두 단계로 보여 준다.
function InviteSheet({ householdId, householdName, onClose }: { readonly householdId: string; readonly householdName: string; readonly onClose: () => void }) {
  const { openToast } = useToast();
  const [hours, setHours] = useState<number>(24);
  const [uses, setUses] = useState<number>(3);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [busy, setBusy] = useState(false);
  const [linkError, setLinkError] = useState(false);
  const [revokeError, setRevokeError] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const inFlight = useRef(false);

  const makeLink = async (value: Issued) => {
    setLinkError(false);
    try {
      const link = await getTossShareLink(`intoss://${APP_NAME}/invite?token=${encodeURIComponent(value.invitation.token)}`);
      setIssued({ ...value, link });
    } catch { setLinkError(true); }
  };
  const retryLink = async () => {
    if (!issued || inFlight.current) return;
    inFlight.current = true; setBusy(true);
    try { await makeLink(issued); }
    finally { inFlight.current = false; setBusy(false); }
  };

  const issue = async () => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true);
    try {
      const invitation = await createInvitation(householdId, hours, uses);
      const value = { invitation, link: null, hours };
      setIssued(value);
      await makeLink(value);
    } catch {
      openToast("링크를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      inFlight.current = false; setBusy(false);
    }
  };

  const shareLink = (link: string) =>
    share({ message: `'${householdName}'에 초대해요. 같이 남은 수량을 확인해요! ${link}` }).catch(() => openToast("공유하지 못했어요."));

  const copy = async (link: string) => {
    try { await navigator.clipboard.writeText(link); openToast("링크를 복사했어요."); }
    catch { openToast("복사하지 못했어요."); }
  };

  const revoke = async (id: string) => {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setRevokeError(false);
    try { await revokeInvitation(householdId, id); setRevoked(true); }
    catch { setRevokeError(true); }
    finally { inFlight.current = false; setBusy(false); }
  };

  return <div className="settings-page invite-page">
    <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="뒤로" disabled={busy} onClick={onClose}><AppIcon name="chevronLeft" /></button></nav>
    <main className="settings-content">
      <header className="settings-heading"><h1 className="settings-title">{revoked ? "초대 링크를 취소했어요" : issued ? "링크가 만들어졌어요" : "초대 링크 만들기"}</h1>
        <p className="settings-description">{revoked ? "이 링크로는 더 이상 참여할 수 없어요." : issued ? `${HOUR_LABEL[issued.hours]} 동안 최대 ${issued.invitation.maxUses}명이 참여할 수 있어요.` : `현재 공간 · ${householdName}`}</p>
      </header>
      {!revoked && !issued && <>
        <section className="salim-choice-field"><h2>유효 시간</h2><div className="chips">{HOURS.map(h => <button type="button" className="chip" key={h} aria-pressed={hours === h} onClick={() => setHours(h)}>{HOUR_LABEL[h]}</button>)}</div></section>
        <section className="salim-choice-field"><h2>참여할 수 있는 사람 수</h2><div className="chips">{USES.map(u => <button type="button" className="chip" key={u} aria-pressed={uses === u} onClick={() => setUses(u)}>{u}명</button>)}</div></section>
        <div className="settings-notice"><strong>발급 직후 링크를 보관해 주세요</strong><p>닫으면 전체 링크를 다시 볼 수 없어요.</p></div>
      </>}
      {!revoked && issued && <>
        <div className="settings-notice settings-preserved"><strong>{householdName} 초대 링크</strong><p>받은 링크를 공유하거나 복사해 주세요.</p></div>
        {issued.link && <div className="link-box">{issued.link}</div>}
        <p className="settings-caption">링크는 지금만 전체를 볼 수 있어요.</p>
        {linkError && <p role="alert">초대는 발급됐지만 공유 링크를 준비하지 못했어요. 새로 발급하지 않고 다시 시도해 주세요.</p>}
        {revokeError && <p role="alert">취소하지 못했어요. 링크는 유지돼요. 다시 취소해 주세요.</p>}
      </>}
    </main>
    <footer className="settings-actions">
      {revoked ? <><Button display="block" onClick={onClose}>멤버로 돌아가기</Button><Button display="block" variant="weak" onClick={() => { setIssued(null); setRevoked(false); setLinkError(false); }}>새 링크 만들기</Button></>
        : issued ? <>
          {issued.link ? <><Button display="block" disabled={busy} onClick={() => issued.link && shareLink(issued.link)}>공유하기</Button><Button display="block" variant="weak" disabled={busy} onClick={() => issued.link && copy(issued.link)}>복사</Button></> : <Button display="block" disabled={busy} loading={busy} onClick={retryLink}>공유 링크 다시 준비</Button>}
          <Button display="block" variant="weak" disabled={busy} onClick={() => revoke(issued.invitation.id)}>{revokeError ? "다시 취소하기" : "이 링크 취소하기"}</Button>
        </> : <Button display="block" disabled={busy} loading={busy} onClick={issue}>링크 만들기</Button>}
    </footer>
  </div>;
}

export function MembersPage({ openInvite = false }: { readonly openInvite?: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { openToast } = useToast();
  const { openConfirm } = useDialog();
  const sheet = useBottomSheet();
  const session = useSession();
  const current = useCurrentHousehold();
  const { household } = current;
  const detailQuery = useHousehold(household?.id);
  const detail = detailQuery.data;

  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["household", household?.id] }),
    queryClient.invalidateQueries({ queryKey: ["me"] }),
  ]);
  const act = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onSuccess: refresh,
    onError: () => openToast("처리하지 못했어요. 잠시 후 다시 시도해 주세요."),
  });

  const showInvite = () => {
    if (!detail || detail.myRole !== "OWNER") return;
    if (detail.householdType === "SINGLE") {
      navigate(`/settings/${detail.id}`);
      return;
    }
    navigate("/invite");
  };


  const showNickname = () => sheet.open({
    className: "salim-numeric-sheet",
    children: <NicknameSheet initial={detail?.myNickname ?? ""} householdName={detail?.name ?? ""} onCancel={sheet.close} onSave={async nickname => {
      await act.mutateAsync(() => changeNickname(detail!.id, nickname)); sheet.close();
    }} />,
    onClose: sheet.close,
  });

  const confirm = async (title: React.ReactNode, description: React.ReactNode, confirmText: string, danger: boolean, run: () => Promise<unknown>, after?: () => void) => {
    const ok = await openConfirm({
      title,
      description: <div className="salim-confirm-content"><ConfirmDialog.CancelButton className="salim-dialog-back" aria-label="취소하고 돌아가기"><AppIcon name="chevronLeft" /></ConfirmDialog.CancelButton>{description}</div>,
      cancelButton: <ConfirmDialog.CancelButton className="salim-button is-secondary">취소</ConfirmDialog.CancelButton>,
      confirmButton: <ConfirmDialog.ConfirmButton className={`salim-button is-primary ${danger ? "is-danger" : ""}`} color={danger ? "danger" : "primary"}>{confirmText}</ConfirmDialog.ConfirmButton>,
    });
    if (ok) act.mutate(run, { onSuccess: after });
  };

  const goHomeAfterExit = async () => {
    await queryClient.invalidateQueries({ queryKey: ["me"] });
    navigate("/", { replace: true });
  };

  if (current.isError) return <QueryFailure title="내 공간을 확인하지 못했어요" onRetry={() => void current.retry()} />;
  if (detailQuery.isError) return <QueryFailure title="멤버 정보를 불러오지 못했어요" onRetry={() => void detailQuery.refetch()} onHome={() => navigate("/items")} />;
  if (!household && !current.loading) return <div className="center"><p>참여 중인 공간이 없어요.</p><Button onClick={() => navigate("/start")}>살림 시작하기</Button></div>;
  if (!detail || session.status !== "ready") return <div className="center">멤버 정보를 불러오고 있어요.</div>;
  const isOwner = detail.myRole === "OWNER";
  const alone = detail.members.length === 1;
  const others = detail.members.filter((member) => member.userId !== session.userId);

  const askTransfer = (member: Member) =>
    confirm(<>{member.nickname}님에게<br />가구장을 넘길까요?</>, <><p>{detail.name}의 관리 권한이 바뀌어요.</p><div className="settings-notice settings-warning"><strong>나는 구성원으로 남아요</strong><p>이 동작은 공간을 나가거나 새 1인가구를 만들지 않아요.</p></div></>, "넘기기", false, () => transferOwnership(detail.id, member.userId));
  const askRemove = (member: Member) =>
    confirm(`멤버 ‘${member.nickname}’을 내보낼까요?`, "내보내면 이 공간의 물품을 볼 수 없어요. 다시 들어오려면 새 초대 링크가 필요해요.", "내보내기", true, () => removeMember(detail.id, member.userId));

  const askLeave = () =>
    confirm(`${detail.name}에서 나갈까요?`, "나가면 이 공간의 물품을 볼 수 없어요. 다시 들어오려면 새 초대 링크가 필요해요.", "나가기", true, () => leaveHousehold(detail.id), goHomeAfterExit);
  const askDissolve = () =>
    confirm("공간을 해산할까요?", <>물품, 수량 변경 이력, 초대 링크가 모두 삭제돼요. <b style={{ color: "#f04452" }}>되돌릴 수 없어요.</b></>, "해산하기", true, () => dissolveHousehold(detail.id), goHomeAfterExit);
  const pickTransfer = () =>
    sheet.open({
      className: "salim-numeric-sheet",
      children: <TransferSheet members={others} onCancel={sheet.close} onPick={(member) => { sheet.close(); void askTransfer(member); }} />,
      onClose: sheet.close,
    });

  const actionsFor = (member: Member, mine: boolean): ReadonlyArray<MemberAction> =>
    mine
      ? [
          { label: "내 이름 바꾸기", onPick: showNickname },
          ...(isOwner && !alone ? [{ label: "가구장 넘기기", onPick: pickTransfer }] : []),
          ...(isOwner && alone ? [{ label: "공간 해산", danger: true, onPick: askDissolve }] : []),
          ...(!isOwner ? [{ label: "공간 나가기", danger: true, onPick: askLeave }] : []),
        ]
      : isOwner
        ? [
            { label: "가구장으로 지정", onPick: () => askTransfer(member) },
            { label: "내보내기", danger: true, onPick: () => askRemove(member) },
          ]
        : [];

  const menuFor = (member: Member, mine: boolean) => {
    const actions = actionsFor(member, mine);
    if (actions.length === 0) return null;
    return (
      <button
        type="button"
        className="member-btn"
        style={{ background: "transparent" }}
        aria-label="더보기"
        onClick={() =>
          sheet.open({
            className: "salim-numeric-sheet",
            children: (
              <ActionSheet
                title={mine ? "내 멤버 메뉴" : member.nickname}
                subtitle={`${member.nickname} · ${member.role === "OWNER" ? "가구장" : "구성원"}`}
                onCancel={sheet.close}
                actions={actions.map((action) => ({ ...action, onPick: () => { sheet.close(); action.onPick(); } }))}
              />
            ),
            onClose: sheet.close,
          })
        }
      >
        <AppIcon name="more" />
      </button>
    );
  };

  if (openInvite && detailQuery.isFetching) return <div className="center">공간 정보를 확인하고 있어요.</div>;
  if (openInvite && detail.householdType === "SINGLE") return <Navigate to={`/settings/${detail.id}`} replace />;
  if (openInvite && isOwner && detail.householdType === "FAMILY") return <InviteSheet householdId={detail.id} householdName={detail.name} onClose={() => navigate("/members")} />;

  return (
    <div className="page members-page">
      <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="목록으로" onClick={() => navigate("/items")}><AppIcon name="chevronLeft" /></button></nav>
      <Top title={<Top.TitleParagraph>멤버 {detail.members.length}명</Top.TitleParagraph>} subtitleBottom={`${detail.name} · ${detail.householdType === "SINGLE" ? "1인가구" : "다인가구"}`} />
      <Link className="members-settings-link" to={`/settings/${detail.id}`}>
        <span className="members-settings-icon"><AppIcon name="settings" size={22} /></span>
        <span className="members-settings-copy"><strong>내 설정</strong><span>{detail.householdType === "SINGLE" ? "1인가구" : "다인가구"} · {isOwner ? "가구장" : "구성원"}</span></span>
        <AppIcon name="settings" />
      </Link>
      {detail.members.map((member, index) => {
        const mine = member.userId === session.userId;
        return (
          <ListRow
            key={member.userId}

            contents={
              <ListRow.Texts
                type="2RowTypeA"
                bottom={`${member.role === "OWNER" ? "가구장" : "구성원"}${mine ? " · 나" : ""}`}
                top={
                  <span className="row">
                    {member.nickname}


                  </span>
                }
              />
            }
            right={menuFor(member, mine)}
          />
        );
      })}
      <footer className="settings-actions home-actions">
        {isOwner && <Button display="block" onClick={showInvite}>{detail.householdType === "SINGLE" ? "다인가구로 바꾸고 초대하기" : "초대 링크 만들기"}</Button>}
        {isOwner && !alone && <Button display="block" variant="weak" onClick={pickTransfer}>가구장 넘기기</Button>}
        {isOwner && alone && <Button display="block" variant="weak" onClick={askDissolve}>공간 해산</Button>}
        {!isOwner && <Button display="block" variant="weak" onClick={askLeave}>공간 나가기</Button>}
      </footer>
    </div>
  );
}
