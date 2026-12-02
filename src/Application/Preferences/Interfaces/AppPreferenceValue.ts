import type { Language } from "@/Shared/Language/Types/Language";

import type { ColorSet } from "../Types/ColorSet";
import type { ThemeMode } from "../Types/ThemeMode";
import type { AppUpdatesPreference } from "./AppUpdatesPreference";
import type { ExperimentalFeaturesPreference } from "./ExperimentalFeaturesPreference";
import type { FilesPagePreference } from "./FilesPagePreference";
import type { OnboardingPreference } from "./OnboardingPreference";
import type { PanelFoldsPreference } from "./PanelFoldsPreference";
import type { SpeechPreference } from "./SpeechPreference";
import type { WindowPreference } from "./WindowPreference";
import type { WorkspaceLayoutPreference } from "./WorkspaceLayoutPreference";

/** Absent fields resolve to defaults at read time. */
export interface AppPreferenceValue
{
  readonly version: 1;
  /** Absent: detected on first startup. */
  readonly locale?: Language;
  /** Absent: "system". */
  readonly themeMode?: ThemeMode;
  readonly colorSet?: ColorSet;
  /** Absent: 1. */
  readonly interfaceScale?: number;
  readonly window?: WindowPreference;
  /** Absent: automatic. */
  readonly updates?: AppUpdatesPreference;
  readonly filesPage?: FilesPagePreference;
  readonly workspaceLayout?: WorkspaceLayoutPreference;
  /** Absent: every panel open. */
  readonly panelFolds?: PanelFoldsPreference;
  /** Absent: every one off. */
  readonly experimental?: ExperimentalFeaturesPreference;
  readonly speech?: SpeechPreference;
  readonly onboarding?: OnboardingPreference;
}
