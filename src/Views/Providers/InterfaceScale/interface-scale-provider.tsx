import { useCallback, useMemo, useState } from "react";

import { InterfaceScaleContext } from "./interface-scale-context";
import { type InterfaceScaleContextValue } from "./Interfaces/InterfaceScaleContextValue";
import { type InterfaceScaleProviderProps } from "./Interfaces/InterfaceScaleProviderProps";

/** A failure to zoom or to persist only warns; the session keeps whatever zoom the webview has. */
export function InterfaceScaleProvider({ bridge, preferences, initialScale, children }: InterfaceScaleProviderProps)
{
  const [scale, setScaleState] = useState(initialScale);

  const setScale = useCallback((next: number): void => {
    setScaleState(next);

    void bridge.setWebviewZoom(next).catch((error: unknown) => {
      console.warn("[droppy] failed to apply interface scale", error);
    });

    void preferences.setInterfaceScale(next).catch((error: unknown) => {
      console.warn("[droppy] failed to persist interface scale", error);
    });
  }, [bridge, preferences]);

  const value = useMemo<InterfaceScaleContextValue>(() => ({ scale, setScale }), [scale, setScale]);

  return <InterfaceScaleContext.Provider value={value}>{children}</InterfaceScaleContext.Provider>;
}
