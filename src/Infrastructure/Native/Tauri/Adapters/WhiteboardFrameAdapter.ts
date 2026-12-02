import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { WhiteboardFramePort } from "@/Application/Ports/Interfaces/WhiteboardFramePort";

export class WhiteboardFrameAdapter
{
  static create(): WhiteboardFramePort
  {
    return {
      async putWhiteboardFrame(html)
      {
        try {
          const id = await invoke<string>("whiteboard.put_frame", { request: { html } });

          // WebView2 serves custom schemes as http://<scheme>.localhost; the other webviews use the scheme itself.
          return navigator.userAgent.includes("Windows") ? `http://droppyframe.localhost/${id}` : `droppyframe://localhost/${id}`;
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }
}
