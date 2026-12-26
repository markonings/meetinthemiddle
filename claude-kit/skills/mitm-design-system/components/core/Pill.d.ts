import * as React from "react";

/** Label boven een kop of in een hoek. */
export interface PillProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Standaard "blue". "light" is voor op blauw, "pink" alleen voor het zwaartepunt. */
  tone?: "blue" | "ink" | "outline" | "light" | "pink";
  /** Standaard "md". */
  size?: "sm" | "md";
}

export declare function Pill(props: PillProps): React.JSX.Element;
