import type { ItemCategory } from "../api/types";
import { AppIcon } from "./AppIcon";
import logoUrl from "../assets/logo.svg";

const STYLE: Record<ItemCategory, { readonly bg: string; readonly fg: string; readonly icon: "droplets" | "sparkles" | "washingMachine" | "utensils" | "more" }> = {
  TOILETRIES: { bg: "#E8F3FF", fg: "#3182F6", icon: "droplets" },
  CLEANING: { bg: "#E9F9EE", fg: "#1FBF5B", icon: "sparkles" },
  LAUNDRY: { bg: "#F3ECFF", fg: "#8A4DFF", icon: "washingMachine" },
  KITCHEN: { bg: "#FFF3E0", fg: "#FF9F00", icon: "utensils" },
  OTHER: { bg: "#F2F4F6", fg: "#8B95A1", icon: "more" },
};

export function CategoryIcon({ category, size = 40 }: { readonly category: ItemCategory; readonly size?: number }) {
  const { bg, fg, icon } = STYLE[category];

  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.3,
        background: bg,
        color: fg,
        display: "grid",
        placeItems: "center",
        flex: "none",
      }}
    >
      <AppIcon name={icon} size={size * 0.55} />
    </span>
  );
}

// 사람마다 다른 색으로 보이는 동그란 이니셜
const AVATAR_COLORS: ReadonlyArray<readonly [string, string]> = [
  ["#E8F3FF", "#1B64DA"],
  ["#E9F9EE", "#12A150"],
  ["#F3ECFF", "#7A3CF0"],
  ["#FFF3E0", "#D98200"],
  ["#FFEEEE", "#D93B49"],
];

export function Avatar({ name, seed, size = 40 }: { readonly name: string; readonly seed: number; readonly size?: number }) {
  const [bg, fg] = AVATAR_COLORS[seed % AVATAR_COLORS.length];

  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: bg,
        color: fg,
        display: "grid",
        placeItems: "center",
        fontWeight: 700,
        fontSize: size * 0.42,
        flex: "none",
      }}
    >
      {name.slice(0, 1)}
    </span>
  );
}

// 확정한 앱 아이콘(design/icons/logo.svg)을 그대로 쓴다.
export function LogoMark({ size = 112 }: { readonly size?: number }) {
  return <img src={logoUrl} alt="살림잇다" width={size} height={size} style={{ borderRadius: size * 0.22, display: "block", boxShadow: "0 8px 22px rgba(27,107,239,.28)" }} />;
}
