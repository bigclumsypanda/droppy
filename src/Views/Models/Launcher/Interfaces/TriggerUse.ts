/** One knock or shortcut and who hears it: "launcher", "hotkey:<name>" or "prompt:<id>". */
export interface TriggerUse
{
  readonly owner: string;
  readonly knock?: string;
  readonly shortcut?: string;
}
