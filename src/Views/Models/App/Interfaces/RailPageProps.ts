import type { ReactNode } from "react";

export interface RailPageProps
{
  readonly value: string;
  readonly children: ReactNode;
  readonly className?: string;
  /** Stays mounted (hidden) once opened, for a page whose content is costly to draw again. */
  readonly keepMounted?: boolean;
}
