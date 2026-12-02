import { useAui } from "@assistant-ui/react";
import { useCallback, useContext } from "react";

import { ChatQueueContext } from "@/Views/Models/Chat/Queue/ChatQueueContext";

export function useStopTurn(): () => void
{
  const aui = useAui();
  const parts = useContext(ChatQueueContext);

  return useCallback(() => {
    if (parts === null) {
      aui.thread.cancelRun();

      return;
    }

    void parts.conductor.signal({ kind: "stop" });
  }, [aui, parts]);
}
