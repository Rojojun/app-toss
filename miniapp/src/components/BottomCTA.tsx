import type { ComponentProps } from "react";
import { Button } from "./DesignControls";

type Props = ComponentProps<typeof Button> & { readonly fixed?: boolean };
function Single({ fixed = false, ...props }: Props) {
  return <div className={fixed ? "app-bottom-cta is-fixed" : "app-bottom-cta"}><Button {...props} display="block" /></div>;
}

// 와이어프레임의 모바일 콘텐츠 폭 안에서 하단 주 행동을 유지한다.
export const BottomCTA = { Single };
