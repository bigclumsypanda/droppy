import type { WhiteboardFramePort } from "@/Application/Ports/Interfaces/WhiteboardFramePort";

import type { MockNativeBridge } from "../Models/MockNativeBridge";

/** No frame scheme: a frame shows as a data URL (its scripts follow the page's policy). */
export const whiteboardFrameMockMethods: ThisType<MockNativeBridge> & WhiteboardFramePort = {
  putWhiteboardFrame(this: MockNativeBridge, html)
  {
    this.calls.push("putWhiteboardFrame");

    return Promise.resolve(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
  },
};
