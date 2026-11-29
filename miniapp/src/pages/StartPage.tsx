import { useNavigate } from "react-router-dom";
import { Button } from "../components/DesignControls";
import { LogoMark } from "../components/CategoryIcon";

export function StartPage() {
  const navigate = useNavigate();
  return <div className="settings-page start-page">
    <main className="start-content">
      <h1>혼자도, 함께도<br />살림을 간편하게</h1>
      <p>나만의 생필품을 관리하거나 가족·동거인과 남은 수량을 함께 확인해요.</p>
      <div className="start-brand"><LogoMark size={96} /></div>
      <p>로그인 화면 없이 바로 시작해요.</p>
    </main>
    <footer className="settings-actions">
      <Button display="block" onClick={() => navigate("/create")}>내 살림 시작하기</Button>
      <Button display="block" variant="weak" onClick={() => navigate("/join")}>초대로 참여하기</Button>
    </footer>
  </div>;
}
