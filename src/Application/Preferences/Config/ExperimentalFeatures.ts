import type { ExperimentalFeature } from "../Interfaces/ExperimentalFeature";
import type { ExperimentalFeaturesPreference } from "../Interfaces/ExperimentalFeaturesPreference";
import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";

/**
 * The registry knows nothing about tools or prompts: each feature's module decides what it contributes while on. A
 * stored switch of a feature this build no longer knows is dropped when preferences are read.
 */
export const EXPERIMENTAL_FEATURES: readonly ExperimentalFeature[] = [];

export const EXPERIMENTAL_FEATURE_IDS: ReadonlySet<ExperimentalFeatureId> = new Set(EXPERIMENTAL_FEATURES.map((feature) => feature.id));

/** Nothing switched explicitly: every experiment keeps its default. */
export const DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE: ExperimentalFeaturesPreference = {};
