import type { SystemNotification } from "@/Application/Ports/Interfaces/SystemNotification";

export interface SystemNotificationPort
{
  /** Never throws: a denied or unavailable permission is silence, so a notification never breaks the turn it reports on. */
  showSystemNotification(notification: SystemNotification): Promise<void>;
}
