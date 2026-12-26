import React from "react";
import { cx } from "./cx.js";

/** Kenmerk of filter. Met onClick wordt het een schakelknop; de gekozen tag wordt rond. */
export function Tag({ active = false, onRemove, removeLabel = "Verwijderen", onClick, className, children, ...rest }) {
  const cls = cx("mitm-tag", active && "is-active", className);
  if (onClick && !onRemove) return <button type="button" aria-pressed={active} onClick={onClick} className={cls} {...rest}>{children}</button>;
  return (
    <span className={cls} onClick={onClick} {...rest}>
      {children}
      {onRemove && (
        <button type="button" className="mitm-tag-x" aria-label={removeLabel} onClick={(e) => { e.stopPropagation(); onRemove(e); }}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" /></svg>
        </button>
      )}
    </span>
  );
}
