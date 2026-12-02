/** Built-in skills the user switched off (`SpeechPreference.skillsOff`), and how one is switched. */
export type BuiltInSkillSwitches = { readonly off: readonly string[]; readonly set: (name: string, on: boolean) => void };
