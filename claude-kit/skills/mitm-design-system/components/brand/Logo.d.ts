import * as React from "react";

/** Het merkteken van Meet in the Middle, met of zonder woordmerk. */
export interface LogoProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, "title"> {
  /** "blue" (op licht), "white" (op blauw), "ink" (één kleur), "mono" (volgt de tekstkleur), "pink", of een CSS-kleur. Standaard "blue". */
  tone?: "blue" | "white" | "ink" | "mono" | "pink" | (string & {});
  /** Hoogte in px; de breedte volgt (30:28). Standaard 40. */
  size?: number | string;
  /** Zet "Meet in the Middle" ernaast. Standaard false. */
  wordmark?: boolean;
  /** Naam voor schermlezers als er geen woordmerk staat. */
  title?: string;
}

export declare function Logo(props: LogoProps): React.JSX.Element;
