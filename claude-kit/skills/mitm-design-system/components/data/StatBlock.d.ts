import * as React from "react";

/** Groot cijfer met korte uitleg. */
export interface StatBlockProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Het cijfer, bijvoorbeeld "3 weken" of "8,4". */
  value: React.ReactNode;
  /** Uitleg in een paar woorden. */
  label: React.ReactNode;
  /** Kleur van het cijfer. "white" en "pink" zijn voor op blauw. Standaard "blue". */
  tone?: "blue" | "ink" | "white" | "pink";
  /** Standaard "md". */
  size?: "sm" | "md" | "lg";
  /** Standaard "start". */
  align?: "start" | "center";
}

export declare function StatBlock(props: StatBlockProps): React.JSX.Element;
