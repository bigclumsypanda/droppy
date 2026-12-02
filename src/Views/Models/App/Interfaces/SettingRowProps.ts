import type { ReactNode } from "react";

export interface SettingRowProps
{
  readonly label: ReactNode;
  /** For controls named by it (`aria-labelledby`). */
  readonly labelId?: string;
  readonly description?: ReactNode;
  readonly children?: ReactNode;
  readonly extra?: ReactNode;
  /** While a master switch above has it off. */
  readonly muted?: boolean;
  readonly testId?: string;
}
