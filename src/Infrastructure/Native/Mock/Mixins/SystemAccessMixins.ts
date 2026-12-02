import type { SystemAccessPort } from "@/Application/Ports/Interfaces/SystemAccessPort";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

/** The browser asks for nothing beyond what the page itself asks. */
export const systemAccessMockMethods: ThisType<MockNativeBridge> & SystemAccessPort = {
  listSystemAccess: () => Promise.resolve([]),
  askSystemAccess: () => Promise.resolve(),
  restartForSystemAccess: () => Promise.resolve(),
};
