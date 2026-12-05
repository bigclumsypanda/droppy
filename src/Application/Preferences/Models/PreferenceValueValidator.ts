import { COLOR_SETS } from "../Config/ColorSets";
import { EXPERIMENTAL_FEATURE_IDS } from "../Config/ExperimentalFeatures";
import { FILES_TILE_SIZE } from "../Config/FilesPagePreferenceConfig";
import { INTERFACE_SCALE_RANGE } from "../Config/InterfaceScaleConfig";
import { THEME_MODES } from "../Config/ThemeModes";
import type { AppUpdatesPreference } from "../Interfaces/AppUpdatesPreference";
import type { ExperimentalFeaturesPreference } from "../Interfaces/ExperimentalFeaturesPreference";
import type { FilesPagePreference } from "../Interfaces/FilesPagePreference";
import type { OnboardingPreference } from "../Interfaces/OnboardingPreference";
import type { PanelFoldsPreference } from "../Interfaces/PanelFoldsPreference";
import type { WindowPreference } from "../Interfaces/WindowPreference";
import type { WorkspaceLayoutPreference } from "../Interfaces/WorkspaceLayoutPreference";
import type { ColorSet } from "../Types/ColorSet";
import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";
import type { ThemeMode } from "../Types/ThemeMode";

/** The persisted payload is untrusted. */
export class PreferenceValueValidator
{
  static isThemeMode(value: unknown): value is ThemeMode
  {
    return typeof value === "string" && (THEME_MODES as readonly string[]).includes(value);
  }

  static isColorSet(value: unknown): value is ColorSet
  {
    return typeof value === "string" && (COLOR_SETS as readonly string[]).includes(value);
  }

  static isInterfaceScale(value: unknown): value is number
  {
    return typeof value === "number" && Number.isFinite(value) && value >= INTERFACE_SCALE_RANGE.min && value <= INTERFACE_SCALE_RANGE.max;
  }

  static isWindowPreference(value: unknown): value is WindowPreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    return (
      typeof value["width"] === "number"
      && typeof value["height"] === "number"
      && typeof value["maximized"] === "boolean"
    );
  }

  static isAppUpdatesPreference(value: unknown): value is AppUpdatesPreference
  {
    return PreferenceValueValidator.isPlainRecord(value) && typeof value["automatic"] === "boolean";
  }

  static isFilesPagePreference(value: unknown): value is FilesPagePreference
  {
    return PreferenceValueValidator.isPlainRecord(value)
      && typeof value["chatAttachmentsInFiles"] === "boolean"
      && typeof value["tileSize"] === "number"
      && value["tileSize"] >= FILES_TILE_SIZE.min
      && value["tileSize"] <= FILES_TILE_SIZE.max;
  }

  static isPanelFoldsPreference(value: unknown): value is PanelFoldsPreference
  {
    return PreferenceValueValidator.isPlainRecord(value)
      && typeof value["list"] === "boolean"
      && typeof value["properties"] === "boolean"
      && typeof value["chat"] === "boolean";
  }

  /** Every size is a finite percentage; absent ones fall back to their defaults. */
  static isWorkspaceLayoutPreference(value: unknown): value is WorkspaceLayoutPreference
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return false;
    }

    const shares = ["listSize", "propertiesSize", "chatSize", "sidebarChatsShare"].every((key) => {
      const size = value[key];

      return size === undefined || (typeof size === "number" && Number.isFinite(size) && size >= 0 && size <= 100);
    });

    return shares && PreferenceValueValidator.isInspectorLayout(value["inspectorFolded"], value["inspectorHeights"]);
  }

  private static isInspectorLayout(folded: unknown, heights: unknown): boolean
  {
    const foldedValid = folded === undefined || (Array.isArray(folded) && folded.every((id) => typeof id === "string"));

    const heightsValid = heights === undefined
      || (PreferenceValueValidator.isPlainRecord(heights) && Object.values(heights).every((height) => typeof height === "number" && Number.isFinite(height) && height >= 0));

    return foldedValid && heightsValid;
  }

  static isOnboardingPreference(value: unknown): value is OnboardingPreference
  {
    return PreferenceValueValidator.isPlainRecord(value)
      && Number.isInteger(value["welcomeTour"])
      && (value["welcomeTour"] as number) >= 0
      && (value["firstRunSetup"] === undefined || typeof value["firstRunSetup"] === "boolean")
      && (value["setup"] === undefined || (Number.isInteger(value["setup"]) && (value["setup"] as number) >= 0));
  }

  /** Unknown ids and non-boolean values are dropped; null when nothing usable remains. */
  static experimentalFeatures(value: unknown): ExperimentalFeaturesPreference | null
  {
    if (!PreferenceValueValidator.isPlainRecord(value)) {
      return null;
    }

    const known: Record<string, boolean> = {};

    for (const [id, enabled] of Object.entries(value)) {
      if (PreferenceValueValidator.isExperimentalFeatureId(id) && typeof enabled === "boolean") {
        known[id] = enabled;
      }
    }

    return Object.keys(known).length === 0 ? null : known;
  }

  private static isExperimentalFeatureId(value: string): value is ExperimentalFeatureId
  {
    return (EXPERIMENTAL_FEATURE_IDS as ReadonlySet<string>).has(value);
  }

  private static isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>>
  {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }
}
