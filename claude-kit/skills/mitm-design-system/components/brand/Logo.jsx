import React from "react";
import { cx } from "../core/cx.js";

/** Het merkteken: twee helften die samen één geheel worden. Links is altijd roze, behalve in één kleur. */
const TONES = {
  blue: ["var(--mitm-pink)", "var(--mitm-blue)"],
  white: ["var(--mitm-pink)", "#fff"],
  ink: ["var(--mitm-ink)", "var(--mitm-ink)"],
  mono: ["currentColor", "currentColor"],
  pink: ["var(--mitm-pink)", "var(--mitm-pink)"],
};

export function Logo({ tone = "blue", size = 40, wordmark = false, title = "Meet in the Middle", className, style, ...rest }) {
  const [left, right] = TONES[tone] || [tone, tone];
  const h = parseFloat(size);
  return (
    <span className={cx("mitm-logo", className)} style={{ fontSize: h * 0.58, ...style }} {...rest}>
      <svg viewBox="0 0 30 28" width={(h * 30) / 28} height={h} role={wordmark ? undefined : "img"} aria-label={wordmark ? undefined : title} aria-hidden={wordmark || undefined}>
        <path d="M14 0a14 14 0 0 0 0 28z" fill={left} />
        <path d="M16 0a14 14 0 0 1 0 28z" fill={right} />
      </svg>
      {wordmark && <span className="mitm-logo-word">Meet in the Middle</span>}
    </span>
  );
}
