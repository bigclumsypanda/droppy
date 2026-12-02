import { type AssistantRuntime, useAui, useLocalRuntime, useRemoteThreadListRuntime } from "@assistant-ui/react";
import { useCallback, useEffect, useMemo } from "react";

import type { ScopedChatRuntimeOptions } from "@/Views/Models/Chat/AssistantUi/Interfaces/ScopedChatRuntimeOptions";
import { ChatAttachmentRefusedError } from "@/Views/Models/Chat/AssistantUi/Runtime/ChatAttachmentRefusedError";
import { DocumentChatAttachmentAdapter } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatAttachmentAdapter";
import { createScopedChatModelAdapter } from "@/Views/Models/Chat/AssistantUi/Runtime/ScopedChatModelAdapter";
import { useScopedChatThreadListAdapter } from "./useScopedChatThreadListAdapter";

export function useScopedChatRuntime(options: ScopedChatRuntimeOptions): AssistantRuntime
{
  const { store, scope, defaultTitlePrefix, runner, projectFiles } = options;
  const threadListAdapter = useScopedChatThreadListAdapter({ store, scope, defaultTitlePrefix });
  const own = useMemo(() => new DocumentChatAttachmentAdapter(store.attachmentSources, projectFiles ?? null), [projectFiles, store]);
  const attachments = options.attachments ?? own;

  // assistant-ui drops the promise of a send, so a refused attachment surfaces as an unhandled rejection; the user has
  // been told already.
  useEffect(() => {
    const quiet = (event: PromiseRejectionEvent): void => {
      if (event.reason instanceof ChatAttachmentRefusedError) {
        event.preventDefault();
      }
    };

    window.addEventListener("unhandledrejection", quiet);

    return () => window.removeEventListener("unhandledrejection", quiet);
  }, []);

  // Runs inside each thread's scope, so the adapter can await the durable id of a brand-new thread before its first turn
  // starts.
  const runtimeHook = useCallback(function ScopedThreadRuntime(): AssistantRuntime {
    const aui = useAui();

    const chatModel = useMemo(() =>
      createScopedChatModelAdapter({
        scope,
        runner,
        resolveThreadId: async () => (await aui.threadListItem.initialize()).remoteId,
      }), [aui]);

    return useLocalRuntime(chatModel, { adapters: { attachments } });
  }, [attachments, runner, scope]);

  return useRemoteThreadListRuntime({ adapter: threadListAdapter, runtimeHook });
}
