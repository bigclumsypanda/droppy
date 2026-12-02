import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";

import type { SystemNotificationPort } from "@/Application/Ports/Interfaces/SystemNotificationPort";

export class SystemNotificationAdapter
{
  static create(): SystemNotificationPort
  {
    return {
      async showSystemNotification(notification)
      {
        try {
          const granted = await isPermissionGranted() || await requestPermission() === "granted";

          if (granted) {
            sendNotification({ title: notification.title, body: notification.body });
          }
        } catch (error) {
          console.warn("[droppy] system notification unavailable", error);
        }
      },
    };
  }
}
