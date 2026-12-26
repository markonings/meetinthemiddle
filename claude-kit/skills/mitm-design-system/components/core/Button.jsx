import React from "react";
import { cx, ARROW } from "./cx.js";

/** De belangrijkste handeling. Aanwijzen maakt de knop minder rond; dat staat in components.css. */
export function Button({ variant = "primary", size = "md", arrow = false, fullWidth = false, href, type = "button", className, children, ...rest }) {
  const cls = cx("mitm-btn", `mitm-btn--${variant}`, `mitm-btn--${size}`, fullWidth && "mitm-btn--full", className);
  const body = (
    <>
      <span>{children}</span>
      {arrow && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={ARROW} />
        </svg>
      )}
    </>
  );
  return href ? <a href={href} className={cls} {...rest}>{body}</a> : <button type={type} className={cls} {...rest}>{body}</button>;
}
