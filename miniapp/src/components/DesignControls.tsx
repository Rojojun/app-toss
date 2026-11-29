import { useId, type CSSProperties, type InputHTMLAttributes, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { ButtonProps as TDSButtonProps } from "@toss/tds-mobile";

type ButtonProps = Omit<TDSButtonProps, "style"> & { style?: CSSProperties };
export function Button({ type = "button", className, style, variant, disabled, loading, size: _size, display: _display, color, as: _as, children, ...props }: ButtonProps) {
  const weak = variant === "weak";
  return <button {...props as unknown as ButtonHTMLAttributes<HTMLButtonElement>} type={type} disabled={disabled || loading}
    aria-busy={loading || undefined} className={`salim-button ${weak ? "is-secondary" : "is-primary"} ${color === "danger" ? "is-danger" : ""} ${className ?? ""}`}
    style={{ width: "100%", minHeight: 52, border: 0, borderRadius: 14, padding: "14px 12px", font: "inherit", fontSize: 16, fontWeight: 600, cursor: disabled || loading ? "default" : "pointer", ...style }}>
    {loading && <span className="salim-loading" aria-hidden="true" />}{children}
  </button>;
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: ReactNode; help?: ReactNode; hasError?: boolean; variant?: string; labelOption?: string;
};
export function TextField({ label, help, hasError, variant: _variant, labelOption: _labelOption, id, className, ...props }: FieldProps) {
  const generated = useId();
  const inputId = id ?? generated;
  const helpId = `${inputId}-help`;
  return <div className={`salim-field ${hasError ? "has-error" : ""} ${className ?? ""}`}>
    {label && <label htmlFor={inputId}>{label}</label>}
    <input {...props} id={inputId} aria-invalid={hasError || undefined} aria-describedby={help ? helpId : props["aria-describedby"]} />
    {help && <p id={helpId}>{help}</p>}
  </div>;
}

function TitleParagraph({ children }: { children?: ReactNode }) { return <>{children}</>; }
function Header({ title, subtitleBottom, right }: { title: ReactNode; subtitleBottom?: ReactNode; right?: ReactNode }) {
  return <header className="salim-screen-heading"><div className="salim-heading-line">
    <div className="salim-screen-title" role="heading" aria-level={1}>{title}</div>{right}
  </div>{subtitleBottom && <div className="salim-screen-subtitle">{subtitleBottom}</div>}</header>;
}
export const Top = Object.assign(Header, { TitleParagraph });

function RowTexts({ top, bottom }: { top?: ReactNode; bottom?: ReactNode; type?: string }) {
  return <div className="salim-row-texts"><strong>{top}</strong>{bottom && <div>{bottom}</div>}</div>;
}
function Row({ left, right, contents, onClick }: { left?: ReactNode; right?: ReactNode; contents?: ReactNode; onClick?: () => void }) {
  return <div className="salim-list-row" role={onClick ? "button" : "listitem"} tabIndex={onClick ? 0 : undefined}
    onClick={onClick} onKeyDown={onClick ? event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onClick(); } } : undefined}>
    {left}<div className="salim-list-content">{contents}</div>{right}
  </div>;
}
export const ListRow = Object.assign(Row, { Texts: RowTexts });

export function Result({ title, description, button }: { title: ReactNode; description?: ReactNode; button?: ReactNode; figure?: ReactNode }) {
  return <div className="settings-page salim-result"><main className="settings-content">
    <h1 className="settings-title">{title}</h1>{description && <p className="settings-description">{description}</p>}
  </main>{button && <footer className="settings-actions">{button}</footer>}</div>;
}
