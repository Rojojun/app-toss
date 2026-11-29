import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, TextField } from "../components/DesignControls";
import { AppIcon } from "../components/AppIcon";

export function JoinInvitationPage() {
  const navigate = useNavigate();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  return <div className="settings-page">
    <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="뒤로" onClick={() => navigate(-1)}><AppIcon name="chevronLeft" /></button></nav>
    <main className="settings-content"><h1 className="settings-title">초대로 참여하기</h1><p className="settings-description">받은 초대 링크를 붙여 넣어 주세요.</p>
      <TextField variant="box" label="초대 링크" aria-label="초대 링크" value={value} hasError={Boolean(error)} help={error || undefined} onChange={event => { setValue(event.target.value); setError(""); }} />
    </main>
    <footer className="settings-actions"><Button display="block" disabled={!value.trim()} onClick={() => {
      try {
        const token = new URL(value.trim()).searchParams.get("token");
        if (!token) throw new Error();
        navigate(`/invite?token=${encodeURIComponent(token)}`);
      } catch { setError("받은 초대 링크 전체를 붙여 넣어 주세요."); }
    }}>초대 확인하기</Button></footer>
  </div>;
}
