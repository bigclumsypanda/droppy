/** Kept in the app, never in a folder, so it cannot be deleted. */
export interface BuiltInSkill
{
  readonly name: string;
  readonly description: string;
  readonly body: string;
  /** The user can switch it off on the Skills page (`SpeechPreference.skillsOff`); the others are always on. */
  readonly switchable?: boolean;
}
