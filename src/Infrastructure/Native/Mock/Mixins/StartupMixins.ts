import type { StartupPort } from "@/Application/Ports/Interfaces/StartupPort";
import type { StartupSetting } from "@/Application/Ports/Interfaces/StartupSetting";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

let mockStartup: StartupSetting = { withSystem: false, inBackground: false };

export const startupMockMethods: ThisType<MockNativeBridge> & StartupPort = {
  readStartup: () => Promise.resolve(mockStartup),
  writeStartup: (setting) => {
    mockStartup = { withSystem: setting.withSystem, inBackground: setting.withSystem && setting.inBackground };

    return Promise.resolve(mockStartup);
  },
  launchedHidden: () => Promise.resolve(false),
};
