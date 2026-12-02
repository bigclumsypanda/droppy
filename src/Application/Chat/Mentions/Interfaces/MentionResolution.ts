import type { MentionItem } from "./MentionItem";

export interface MentionResolution
{
  readonly item: MentionItem;
  /** The id belongs to the run's project. */
  readonly inScope: boolean;
}
