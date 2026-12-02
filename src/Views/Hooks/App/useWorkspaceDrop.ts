import type { FileDropInput } from "@/Application/Projects/Files/Drop/Interfaces/FileDropInput";
import type { Point } from "@/Shared/Geometry/Point";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import type { WorkspaceDropInput } from "./Interfaces/WorkspaceDropInput";

export function useWorkspaceDrop(input: WorkspaceDropInput): (inputs: readonly FileDropInput[], position?: Point) => Promise<void>
{
  const { notify } = useNotifications();
  const { addChatFiles, addProjectFiles, t } = input;

  const at = (position: Point | undefined, selector: string): Element | null => {
    if (position === undefined || typeof document.elementFromPoint !== "function") {
      return null;
    }

    return document.elementFromPoint(position.x, position.y)?.closest(selector) ?? null;
  };

  return async (inputs, position) => {
    if (addChatFiles !== null && at(position, "[data-chat-drop]") !== null) {
      await addChatFiles(inputs);

      return;
    }

    const paths = inputs.flatMap((dropped) => dropped.path === undefined ? [] : [dropped.path]);

    if (addProjectFiles !== null && paths.length > 0) {
      await addProjectFiles(paths);

      return;
    }

    if (inputs.length > 0) {
      notify(t("app:dropUnsupported", { names: inputs.map((dropped) => dropped.name).join(", ") }), { tone: "error" });
    }
  };
}
