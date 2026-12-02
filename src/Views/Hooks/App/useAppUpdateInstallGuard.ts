import { useEffect, useRef } from "react";

import { useAppUpdates } from "@/Views/Providers/Updates/app-updates-context";

/**
 * A running turn is stopped before an update restarts Droppy (every change is already written), so the restart never
 * cuts a reply in half silently.
 */
export function useAppUpdateInstallGuard(stopGeneration: () => Promise<void>): void
{
  const updates = useAppUpdates();
  const stopRef = useRef(stopGeneration);

  stopRef.current = stopGeneration;

  useEffect(() =>
    updates?.setInstallGuard(async () => {
      await stopRef.current();

      return true;
    }), [updates]);
}
