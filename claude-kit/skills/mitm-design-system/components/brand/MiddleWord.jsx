import React from "react";
import { cx } from "../core/cx.js";

/** Breedte per letter: smal aan de randen, breed in het midden. */
export const widths = (n) => Array.from({ length: n }, (_, i) => {
  const c = (n - 1) / 2;
  return n < 3 ? 100 : Math.round(50 + 72 * (1 - Math.abs(i - c) / c) ** 0.8);
});

/** Het middenwoord: één woord waarvan de letters naar het midden toe breder worden. */
export function MiddleWord({ children, className, ...rest }) {
  const word = String(children);
  const letters = [...word];
  const w = widths(letters.length);
  return (
    <span className={cx("mitm-middle", className)} role="img" aria-label={word} {...rest}>
      {letters.map((l, i) => <i key={i} aria-hidden="true" style={{ "--w": `${w[i]}%` }}>{l}</i>)}
    </span>
  );
}
