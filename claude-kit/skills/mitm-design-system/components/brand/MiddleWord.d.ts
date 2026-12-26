import * as React from "react";

/** Eén woord waarvan de letters naar het midden toe breder worden. Eén per compositie. */
export interface MiddleWordProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Het woord, als gewone tekst. Werkt het best met 4 tot 8 letters. */
  children: string;
}

export declare function MiddleWord(props: MiddleWordProps): React.JSX.Element;
/** Letterbreedtes in procenten voor een woord van n letters. */
export declare function widths(n: number): number[];
