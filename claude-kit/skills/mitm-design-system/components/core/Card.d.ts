import * as React from "react";

/** Inhoudsvlak met optioneel beeld, label, titel, tekst en voet. */
export interface CardProps extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
  /** Vlakkleur. Standaard "light". "pink" alleen voor het zwaartepunt. */
  tone?: "light" | "pink" | "blue" | "ink" | "paper";
  /** Beeld bovenaan, bijgesneden op 16:10. */
  image?: string;
  imageAlt?: string;
  /** Klein label boven de titel. */
  eyebrow?: string;
  title?: React.ReactNode;
  children?: React.ReactNode;
  /** Tekst linksonder, bijvoorbeeld een datum. */
  footer?: React.ReactNode;
  /** Maakt er een link van. */
  href?: string;
  /** Vormverandering bij aanwijzen, zonder link. */
  interactive?: boolean;
  /** Pijl rechtsonder. */
  arrow?: boolean;
}

export declare function Card(props: CardProps): React.JSX.Element;
