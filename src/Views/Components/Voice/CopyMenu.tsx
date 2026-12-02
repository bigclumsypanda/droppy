import { Copy, TextSelect } from "lucide-react";
import { type ReactElement, useState } from "react";
import { useTranslation } from "react-i18next";

import { RuntimePlatform } from "@/Shared/Lib/Models/RuntimePlatform";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuShortcut, ContextMenuTrigger } from "@/Views/Components/Ui/context-menu";
import { NativeContextMenuGuard } from "@/Views/Lib/ContextMenu/NativeContextMenuGuard";
import { BlockText } from "@/Views/Models/Voice/BlockText";
import type { CopyableText } from "@/Views/Models/Voice/Interfaces/CopyableText";

/** A field in the block keeps the engine's own Cut/Copy/Paste menu. */
export function CopyMenu({ read, children }: {
  readonly read: (block: HTMLElement) => CopyableText;
  readonly children: ReactElement;
})
{
  const { t } = useTranslation("voice");
  const [text, setText] = useState<CopyableText>(BlockText.NONE);
  const whole = text.whole;

  const copy = (value: string): void => {
    // A refused write (the window lost focus) leaves the clipboard as it was: nothing to tell.
    navigator.clipboard.writeText(value).catch(() => undefined);
  };

  return (
    <ContextMenu>
      <ContextMenuTrigger
        asChild
        onContextMenuCapture={(event) => {
          if (NativeContextMenuGuard.isEditable(event.target)) {
            // Neither this menu nor the guard: the field's own menu opens.
            event.stopPropagation();

            return;
          }

          setText(read(event.currentTarget));
        }}
      >
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent className="min-w-44">
        <ContextMenuItem disabled={text.picked.length === 0} onSelect={() => copy(text.picked)}>
          <Copy aria-hidden="true" />
          {t("whiteboard.copy")}
          <ContextMenuShortcut>{RuntimePlatform.isMac() ? "⌘C" : "Ctrl+C"}</ContextMenuShortcut>
        </ContextMenuItem>
        {whole !== null && (
          <ContextMenuItem onSelect={() => copy(whole)}>
            <TextSelect aria-hidden="true" />
            {t("whiteboard.copyAll")}
          </ContextMenuItem>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
