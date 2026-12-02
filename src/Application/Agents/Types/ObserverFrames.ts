/** A count or pace the agent did not ask for is the user's setting at the moment of the look. */
export type ObserverFrames = { readonly kind: "single" } | { readonly kind: "storyboard"; readonly count?: number; readonly perSecond?: number };
