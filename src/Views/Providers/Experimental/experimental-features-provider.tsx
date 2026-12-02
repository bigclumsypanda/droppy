import { useEffect } from "react";

import { ExperimentalFeaturesContext } from "./experimental-features-context";
import type { ExperimentalFeaturesProviderProps } from "./Interfaces/ExperimentalFeaturesProviderProps";

/** Until the stored switches load, every experiment reads as off, as it does for an unreadable store. */
export function ExperimentalFeaturesProvider({ store, children }: ExperimentalFeaturesProviderProps)
{
  useEffect(() => {
    void store.load().catch((error: unknown) => {
      console.warn("[droppy] failed to load experimental features", error);
    });
  }, [store]);

  return <ExperimentalFeaturesContext.Provider value={store}>{children}</ExperimentalFeaturesContext.Provider>;
}
