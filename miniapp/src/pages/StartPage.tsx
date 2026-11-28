import { useNavigate } from "react-router-dom";
import { BottomCTA } from "../components/BottomCTA";
import { LogoMark } from "../components/CategoryIcon";

export function StartPage() {
  const navigate = useNavigate();
  return (
    <div className="page">
      <div className="center">
        <div className="hero">
          <LogoMark size={112} />
          <h1>혼자도, 함께도<br />살림을 간편하게 관리해요</h1>
          <p>나만의 생필품을 관리하거나<br />가족·동거인과 남은 수량을 함께 확인해요.</p>
          <p>로그인 화면 없이 바로 시작해요.</p>
        </div>
      </div>
      <BottomCTA.Single fixed onClick={() => navigate("/create")}>내 살림 시작하기</BottomCTA.Single>
      <div className="foot-link" style={{ position: "fixed", left: 0, right: 0, bottom: 96, zIndex: 1, color: "#191f28", fontSize: 14, fontWeight: 600 }}>
        <button type="button" className="text-link" onClick={() => navigate("/join")}>초대로 참여하기</button>
      </div>
    </div>
  );
}
