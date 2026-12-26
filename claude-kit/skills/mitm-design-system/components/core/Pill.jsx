import React from "react";
import { cx } from "./cx.js";

/** Label dat zegt waar je bent, boven een kop of linksboven op een slide. Niet klikbaar. */
export function Pill({ tone = "blue", size = "md", className, children, ...rest }) {
  return <span className={cx("mitm-pill", `mitm-pill--${tone}`, `mitm-pill--${size}`, className)} {...rest}>{children}</span>;
}
