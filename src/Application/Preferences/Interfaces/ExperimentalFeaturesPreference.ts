import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";

/** An absent id keeps its default (off). */
export type ExperimentalFeaturesPreference = Readonly<Partial<Record<ExperimentalFeatureId, boolean>>>;
