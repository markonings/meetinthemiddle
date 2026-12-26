import React from "react";
import { cx } from "./cx.js";

/** Tekstveld: label en invoer in één vlak, dat ronder wordt bij focus. */
export function Input({ label, hint, error, id, className, style, ...rest }) {
  const auto = React.useId();
  const inputId = id || auto;
  const note = error || hint;
  return (
    <div className={cx("mitm-field", error && "is-error", className)} style={style}>
      <div className="mitm-field-box">
        {label && <label htmlFor={inputId}>{label}</label>}
        <input type="text" {...rest} id={inputId} aria-invalid={error ? true : undefined} aria-describedby={note ? `${inputId}-note` : undefined} />
      </div>
      {note && <span id={`${inputId}-note`} className="mitm-field-note" role={error ? "alert" : undefined}>{note}</span>}
    </div>
  );
}
