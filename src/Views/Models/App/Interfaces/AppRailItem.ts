import type { LucideIcon } from "lucide-react";

import type { AgentSetupTopic } from "../Types/AgentSetupTopic";

export interface AppRailItem<TValue extends string = string>
{
  readonly value: TValue;
  /** Tooltip and accessible name. */
  readonly labelKey: string;
  readonly icon: LucideIcon;
  readonly topic?: AgentSetupTopic;
}
