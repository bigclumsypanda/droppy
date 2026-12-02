import { useEffect, useMemo, useState } from "react";

import type { PersistenceState } from "@/Application/Persistence/Interfaces/PersistenceState";

import { type PersistenceContextValue } from "./Interfaces/PersistenceContextValue";
import { type PersistenceProviderProps } from "./Interfaces/PersistenceProviderProps";
import { PersistenceContext } from "./persistence-context";

/**
 * Non-blocking: the app stays usable when SQLite is unavailable or degraded; views read `state.detail` to show a
 * diagnostic.
 */
export function PersistenceProvider({ persistence, children }: PersistenceProviderProps)
{
  const [state, setState] = useState<PersistenceState>(() => persistence.state);

  useEffect(() => {
    let disposed = false;

    void persistence.init().then((nextState) => {
      if (!disposed) {
        setState(nextState);
      }
    });

    // `pagehide` runs once for the app's lifetime, unlike an effect cleanup Strict Mode invokes in development; closing is
    // best-effort and never holds up teardown.
    const close = (): void => {
      void persistence.close();
    };

    window.addEventListener("pagehide", close);

    return () => {
      disposed = true;
      window.removeEventListener("pagehide", close);
    };
  }, [persistence]);

  const value = useMemo<PersistenceContextValue>(() => ({ persistence, state }), [persistence, state]);

  return <PersistenceContext.Provider value={value}>{children}</PersistenceContext.Provider>;
}
