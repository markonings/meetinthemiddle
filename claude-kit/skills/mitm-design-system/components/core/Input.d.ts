import * as React from "react";

/** Tekstveld met label, hulptekst en foutmelding. */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Zichtbaar label in het vlak. */
  label?: string;
  /** Hulptekst eronder. */
  hint?: string;
  /** Foutmelding; vervangt de hulptekst en kleurt het veld. */
  error?: string;
}

export declare function Input(props: InputProps): React.JSX.Element;
