import React from "react";
import { cx } from "../core/cx.js";

/** Eén groot cijfer met een korte uitleg. */
export function StatBlock({ value, label, tone = "blue", size = "md", align = "start", className, ...rest }) {
  return (
    <div className={cx("mitm-stat", `mitm-stat--${tone}`, `mitm-stat--${size}`, align === "center" && "mitm-stat--center", className)} {...rest}>
      <span className="mitm-stat-value">{value}</span>
      <span className="mitm-stat-label">{label}</span>
    </div>
  );
}
