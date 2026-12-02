import { useMemo } from "react";

import { Toaster } from "@/Views/Components/Ui/sonner";

import type { NotificationsContextValue } from "./Interfaces/NotificationsContextValue";
import type { NotificationsProviderProps } from "./Interfaces/NotificationsProviderProps";
import { notifyWithSonner } from "./Models/notifyWithSonner";
import { NotificationsContext } from "./notifications-context";

/**
 * One surface for the whole shell, so every view and dialog shares one queue. Toasts are silent: the only voice in the
 * app is Droppy's own.
 */
export function NotificationsProvider({ children }: NotificationsProviderProps)
{
  const value = useMemo<NotificationsContextValue>(() => ({ notify: (message, options) => notifyWithSonner(message, options) }), []);

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      <Toaster position="bottom-right" closeButton={true} />
    </NotificationsContext.Provider>
  );
}
