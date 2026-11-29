import { useEffect, useState, type MouseEvent } from "react";
import { useBottomSheet } from "@toss/tds-mobile";
import { Button, TextField } from "./DesignControls";
import { AppIcon } from "./AppIcon";
import { adjustedStock } from "../lib/stock-adjustment";

const MIN = 0;
const MAX = 2_147_483_647;

const clamp = (value: number): number => Math.min(MAX, Math.max(MIN, value));

function InputSheet({ initial, title, min = 0, current, onCancel, onSubmit }: { readonly initial: number; readonly title: string; readonly min?: number; readonly current?: string; readonly onCancel: () => void; readonly onSubmit: (value: number) => void }) {
  const [text, setText] = useState(String(initial));
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const digits = text.replace(/\D/g, "");
  const value = digits === "" || Number(digits) < min || Number(digits) > MAX ? null : Number(digits);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => setKeyboardHeight(Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop));
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    update();
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  return (
    <div className="settings-page salim-quantity-form" style={{ paddingBottom: keyboardHeight }}>
      <nav className="settings-navigation"><button type="button" className="settings-back" aria-label="취소하고 돌아가기" onClick={onCancel}><AppIcon name="chevronLeft" /></button></nav>
      <main className="settings-content"><header className="settings-heading"><h1 className="settings-title">{title}</h1>{current && <p className="settings-description">현재 남은 수량 · {current}</p>}</header>
      <TextField
        variant="box"
        label={min === 1 ? "추가하거나 사용할 수량" : "숫자"}
        aria-label={min === 1 ? "추가하거나 사용할 수량" : "숫자"}
        labelOption="sustain"
        inputMode="numeric"
        autoFocus
        value={text}
        maxLength={10}
        hasError={digits !== "" && value === null}
        help={digits !== "" && value === null ? `${min}부터 ${MAX.toLocaleString()}까지 입력해 주세요.` : undefined}
        onFocus={(event) => event.target.select()}
        onClick={(event) => event.currentTarget.select()}
        onMouseUp={(event) => event.preventDefault()}
        onChange={(event) => setText(event.target.value.replace(/\D/g, ""))}
      />
      {min === 1 && <div className="settings-notice settings-preserved"><strong>확인만 하면 재고는 바뀌지 않아요</strong><p>돌아온 화면에서 사용 또는 추가를 눌러 적용해요.</p></div>}
      </main><footer className="settings-actions">
        <Button display="block" disabled={value === null} onClick={() => value !== null && onSubmit(value)}>확인</Button>
        <Button display="block" variant="weak" onClick={onCancel}>취소</Button>
      </footer>
    </div>
  );
}

// −/+ 는 그대로 두고, 가운데 숫자를 누르면 숫자를 직접 입력하는 시트를 연다.
export function QuantitySpinner({
  size,
  number,
  title = "수량 입력",
  onNumberChange,
  mode = "absolute",
  disabled = false,
  unit = "",
}: {
  readonly size: "tiny" | "small" | "medium" | "large";
  readonly number: number;
  readonly title?: string;
  readonly onNumberChange: (value: number) => void;
  readonly mode?: "absolute" | "delta";
  readonly disabled?: boolean;
  readonly unit?: string;
}) {
  const sheet = useBottomSheet();
  const [amount, setAmount] = useState(1);
  const delta = mode === "delta";
  const displayed = delta ? amount : number;
  const decrease = delta ? adjustedStock(number, amount, -1) : clamp(number - 1);
  const increase = delta ? adjustedStock(number, amount, 1) : clamp(number + 1);

  const showInput = () => {
    if (disabled) return;
    sheet.open({
      className: "salim-numeric-sheet",
      children: (
        <InputSheet
          initial={displayed}
          current={delta ? `${number}${unit}` : undefined}
          onCancel={sheet.close}
          min={delta ? 1 : 0}
          title={delta ? "변경할 수량" : title}
          onSubmit={(value) => {
            sheet.close();
            if (delta) setAmount(value);
            else if (value !== number) onNumberChange(value);
          }}
        />
      ),
      onClose: sheet.close,
    });
  };

  const openInput = (event: MouseEvent<HTMLDivElement>) => {
    if ((event.target as Element).closest("button")) return;
    event.stopPropagation();
    showInput();
  };

  if (!delta) return <button type="button" className="quantity-absolute" disabled={disabled} aria-label={`수량 ${displayed}${unit}, 직접 입력`} aria-haspopup="dialog" onClick={showInput}>{displayed}{unit}</button>;

  return (
    <div className="quantity-control" data-size={size} onClick={openInput} role="group" aria-label={title}>
      <button type="button" aria-label={delta ? `${amount}${unit} 사용` : "수량 줄이기"} disabled={disabled || decrease === null || (!delta && number <= MIN)} onClick={() => decrease !== null && onNumberChange(decrease)}><AppIcon name="minus" /></button>
      <button type="button" className="quantity-value" style={String(displayed).length > 5 ? { fontSize: 14 } : undefined} disabled={disabled} aria-label={`${delta ? "변경량" : "수량"} ${displayed}${unit}, 직접 입력`} aria-haspopup="dialog" onClick={showInput}>{displayed}</button>
      <button type="button" aria-label={delta ? `${amount}${unit} 추가` : "수량 늘리기"} disabled={disabled || increase === null || (!delta && number >= MAX)} onClick={() => increase !== null && onNumberChange(increase)}><AppIcon name="plus" /></button>
    </div>
  );
}
