import type { ChoiceOption } from "./ChoiceOption";

export interface ChoiceGroupProps<Value extends string>
{
  /** Names the group for assistive technology. */
  readonly label: string;
  readonly options: readonly ChoiceOption<Value>[];
  /** Empty when none of the options is chosen (a device unplugged). */
  readonly value: Value | "";
  readonly onChange: (value: Value) => void;
  /**
   * `tiles`: a sign over a word, side by side and wrapping, every tile one width however many there are; `list`: one
   * row each, a sign before a word, for long names (devices, models).
   */
  readonly layout?: "tiles" | "list";
  /** `compact` fits the chat's side panel: tiles there are a sign beside a word. */
  readonly size?: "default" | "compact";
  readonly disabled?: boolean;
  readonly testId?: string;
}
