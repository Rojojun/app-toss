import { Check, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleDot, Clock, Droplets, Ellipsis, Minus, Pencil, Plus, Settings, Sparkles, Users, Utensils, WashingMachine } from "lucide-react";

const icons = { check: Check, chevronDown: ChevronDown, chevronLeft: ChevronLeft, chevronRight: ChevronRight, circle: Circle, circleDot: CircleDot, clock: Clock, droplets: Droplets, more: Ellipsis, minus: Minus, pencil: Pencil, plus: Plus, settings: Settings, sparkles: Sparkles, users: Users, utensils: Utensils, washingMachine: WashingMachine };

/** 앱 UI 아이콘의 단일 기준: Lucide, 24px viewBox, 2px stroke. */
export function AppIcon({ name, size = 20 }: { readonly name: keyof typeof icons; readonly size?: number }) {
  const Icon = icons[name];
  return <Icon size={size} strokeWidth={2} aria-hidden="true" focusable="false" className="app-icon" />;
}
