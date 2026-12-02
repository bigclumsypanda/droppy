import type { LucideIcon } from "lucide-react";

/** One answer of a choice shown whole (`ChoiceGroup`): a sign and a word or two. */
export interface ChoiceOption<Value extends string>
{
  readonly value: Value;
  readonly label: string;
  /** A picture, or up to two letters drawn as a badge (a voice's initial, a language's code). */
  readonly icon: LucideIcon | string;
  /** A short fact beside the label in a list (a size, an API); tiles leave it out. */
  readonly detail?: string;
  /** The whole name when the label is cut short. */
  readonly title?: string;
  readonly disabled?: boolean;
}
