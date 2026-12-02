import type { SystemNotificationPort } from "@/Application/Ports/Interfaces/SystemNotificationPort";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

export const systemNotificationMockMethods: ThisType<MockNativeBridge> & SystemNotificationPort = {
  showSystemNotification(this: MockNativeBridge, notification)
  {
    this.calls.push("showSystemNotification");
    console.info(`[droppy] notification: ${notification.title} — ${notification.body}`);

    return Promise.resolve();
  },
};
