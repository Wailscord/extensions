import type { ReactNode } from "react";

export function Dots({ size = 24 }: { size?: number }): ReactNode {
  return <svg className="more-typing-indicators-dots" width={size} height={size / 2} viewBox="0 0 24 12" aria-hidden>
    {[4, 12, 20].map((x) => <circle key={x} cx={x} cy="6" r="3" fill="currentColor" />)}
  </svg>;
}
