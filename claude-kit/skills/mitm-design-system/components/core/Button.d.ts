import * as React from "react";

/** Knop: 4 varianten, 3 maten, optionele pijl. */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** "primary" (blauw, op licht), "secondary" (lila vlak), "ghost" (onderstreepte tekst), "inverse" (roze, op blauw). Standaard "primary". */
  variant?: "primary" | "secondary" | "ghost" | "inverse";
  /** Hoogte 44, 54 of 66px. Standaard "md". */
  size?: "sm" | "md" | "lg";
  /** Pijl achter de tekst. */
  arrow?: boolean;
  /** Volle breedte van de ouder. */
  fullWidth?: boolean;
  /** Maakt er een link van. */
  href?: string;
}

export declare function Button(props: ButtonProps): React.JSX.Element;
