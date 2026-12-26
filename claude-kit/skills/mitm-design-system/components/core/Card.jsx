import React from "react";
import { cx, ARROW } from "./cx.js";

/** Vlak voor één onderwerp. Zet kaarten in .mitm-group als ze bij elkaar horen. */
export function Card({ tone = "light", image, imageAlt = "", eyebrow, title, children, footer, href, interactive = false, arrow = false, className, ...rest }) {
  const Comp = href ? "a" : "div";
  return (
    <Comp href={href} className={cx("mitm-card", `mitm-card--${tone}`, (interactive || href) && "is-interactive", className)} {...rest}>
      {image && <div className="mitm-card-media"><img src={image} alt={imageAlt} /></div>}
      <div className="mitm-card-body">
        {eyebrow && <span className="mitm-card-eyebrow">{eyebrow}</span>}
        {title && <h3 className="mitm-card-title">{title}</h3>}
        {children && <div className="mitm-card-text">{children}</div>}
        {(footer || arrow) && (
          <div className="mitm-card-foot">
            {footer && <span>{footer}</span>}
            {arrow && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ARROW} /></svg>}
          </div>
        )}
      </div>
    </Comp>
  );
}
