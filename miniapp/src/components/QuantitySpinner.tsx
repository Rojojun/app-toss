import { useEffect, useState, type MouseEvent } from "react";
import { Button, TextField, useBottomSheet } from "@toss/tds-mobile";
import { AppIcon } from "./AppIcon";
import { adjustedStock } from "../lib/stock-adjustment";

const MIN = 0;
const MAX = 2_147_483_647;

const clamp = (value: number): number => Math.min(MAX, Math.max(MIN, value));

function InputSheet({ initial, title, min = 0, onSubmit }: { readonly initial: number; readonly title: string; readonly min?: number; readonly onSubmit: (value: number) => void }) {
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
    <div className="stack" style={{ paddingBottom: 24, transform: `translateY(-${keyboardHeight}px)` }}>
      <h3 className="sheet-title">{title}</h3>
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
      <div className="pad">
        <Button display="block" disabled={value === null} onClick={() => value !== null && onSubmit(value)}>확인</Button>
      </div>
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
      children: (
        <InputSheet
          initial={displayed}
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

  return (
    <div className="quantity-control" data-size={size} onClick={openInput} role="group" aria-label={title}>
      <button type="button" aria-label={delta ? `${amount}${unit} 사용` : "수량 줄이기"} disabled={disabled || decrease === null || (!delta && number <= MIN)} onClick={() => decrease !== null && onNumberChange(decrease)}><AppIcon name="minus" /></button>
      <button type="button" className="quantity-value" style={String(displayed).length > 5 ? { fontSize: 14 } : undefined} disabled={disabled} aria-label={`${delta ? "변경량" : "수량"} ${displayed}${unit}, 직접 입력`} aria-haspopup="dialog" onClick={showInput}>{displayed}</button>
      <button type="button" aria-label={delta ? `${amount}${unit} 추가` : "수량 늘리기"} disabled={disabled || increase === null || (!delta && number >= MAX)} onClick={() => increase !== null && onNumberChange(increase)}><AppIcon name="plus" /></button>
    </div>
  );
}
