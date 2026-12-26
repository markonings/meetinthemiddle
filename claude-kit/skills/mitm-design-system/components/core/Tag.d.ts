import * as React from "react";

/** Kenmerk of filter. */
export interface TagProps extends React.HTMLAttributes<HTMLElement> {
  /** Gekozen: ronder en gevuld. */
  active?: boolean;
  /** Toont een kruisje dat dit aanroept. */
  onRemove?: (e: React.MouseEvent) => void;
  /** Naam van het kruisje voor schermlezers. Standaard "Verwijderen". */
  removeLabel?: string;
  /** Maakt er een schakelknop van (44px hoog, aria-pressed). */
  onClick?: React.MouseEventHandler<HTMLElement>;
}

export declare function Tag(props: TagProps): React.JSX.Element;
