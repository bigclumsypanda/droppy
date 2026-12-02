import type { OnboardingPreference } from "../Interfaces/OnboardingPreference";

export const DEFAULT_ONBOARDING_PREFERENCE: OnboardingPreference = { welcomeTour: 0, setup: 0 };

/** A stored lower version shows the setup again. */
export const FIRST_RUN_SETUP_VERSION = 1;
