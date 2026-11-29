import { Button, Result } from "./components/DesignControls";
import { Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import { Skeleton } from "@toss/tds-mobile";
import { useSession } from "./session";
import { useCurrentHousehold } from "./hooks";
import { StartPage } from "./pages/StartPage";
import { CreateHouseholdPage } from "./pages/CreateHouseholdPage";
import { HomePage } from "./pages/HomePage";
import { ItemDetailPage } from "./pages/ItemDetailPage";
import { ItemFormPage } from "./pages/ItemFormPage";
import { MembersPage } from "./pages/MembersPage";
import { InviteAcceptPage } from "./pages/InviteAcceptPage";
import { SettingsPage } from "./pages/SettingsPage";
import { JoinInvitationPage } from "./pages/JoinInvitationPage";
import { QueryFailure } from "./components/QueryFailure";

function Loading() {
  return <div className="settings-page"><main className="settings-content salim-loading-page">
    <h1 className="settings-title">내 살림을 불러오고 있어요</h1><p className="settings-description">잠시만 기다려 주세요.</p>
    <div className="salim-skeleton" aria-label="불러오는 중" role="status"><i /><i /><i /></div>
  </main></div>;
}

function Landing() {
  const { loading, household, isError, retry } = useCurrentHousehold();
  if (isError) return <QueryFailure title="내 공간을 확인하지 못했어요" onRetry={() => void retry()} />;
  if (loading) return <Loading />;
  return <Navigate to={household ? "/items" : "/start"} replace />;
}

function Invite() {
  const [params] = useSearchParams();
  const token = params.get("token");
  return token ? <InviteAcceptPage token={token} /> : <MembersPage openInvite />;
}

export function App() {
  const session = useSession();

  if (session.status === "loading") return <Loading />;
  if (session.status === "error")
    return (
      <Result
        title="연결하지 못했어요"
        description={session.message}
        button={<Button onClick={session.retry}>다시 시도</Button>}
      />
    );

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/start" element={<StartPage />} />
      <Route path="/create" element={<CreateHouseholdPage />} />
      <Route path="/items" element={<HomePage />} />
      <Route path="/items/new" element={<ItemFormPage />} />
      <Route path="/items/:itemId" element={<ItemDetailPage />} />
      <Route path="/items/:itemId/edit" element={<ItemFormPage />} />
      <Route path="/members" element={<MembersPage />} />
      <Route path="/settings/:householdId" element={<SettingsPage />} />
      <Route path="/invite" element={<Invite />} />
      <Route path="/join" element={<JoinInvitationPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
