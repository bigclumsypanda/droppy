import { createContext, useContext } from "react";

import { type NotificationsContextValue } from "./Interfaces/NotificationsContextValue";

export const NotificationsContext = createContext<NotificationsContextValue | null>(null);

/** Throws outside `NotificationsProvider`. */
export function useNotifications(): NotificationsContextValue
{
  const context = useContext(NotificationsContext);

  if (context === null) {
    throw new Error("useNotifications must be used inside NotificationsProvider");
  }

  return context;
}
