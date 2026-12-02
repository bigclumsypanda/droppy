import { createContext, useContext } from "react";

import type { ExperimentalFeatureStore } from "@/Application/Preferences/Models/ExperimentalFeatureStore";

export const ExperimentalFeaturesContext = createContext<ExperimentalFeatureStore | null>(null);

/** null outside `ExperimentalFeaturesProvider` (isolated tests). */
export function useExperimentalFeatures(): ExperimentalFeatureStore | null
{
  return useContext(ExperimentalFeaturesContext);
}
