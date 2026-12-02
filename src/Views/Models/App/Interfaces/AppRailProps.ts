import type { AgentSetupStatus } from "./AgentSetupStatus";
import type { AppRailItem } from "./AppRailItem";

export interface AppRailProps<TValue extends string>
{
  readonly label: string;
  readonly items: readonly AppRailItem<TValue>[];
  /** Without it the rail shows no badges. */
  readonly status?: AgentSetupStatus;
  /** Each item's test id is `<prefix>-<value>`. */
  readonly testIdPrefix: string;
  readonly onMark: () => void;
}
