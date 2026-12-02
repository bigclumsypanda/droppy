import { SquarePen } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { Button } from "@/Views/Components/Ui/button";
import { AppUpdateIndicator } from "@/Views/Containers/App/AppUpdateIndicator";
import { PanelToggle } from "@/Views/Layouts/PanelToggle";
import { ThemeMenu } from "@/Views/Layouts/ThemeMenu";
import { WindowTitleBar } from "@/Views/Layouts/WindowTitleBar";
import type { SidePanels } from "@/Views/Models/App/Interfaces/SidePanels";

/**
 * The panel buttons stand in the bar's corners inside the window's own buttons: on macOS the left one after the
 * traffic lights, on Windows the right one before minimize, maximize and close.
 */
export function HomeTitleBar({ bridge, platform, title, panels, newChat }: {
  readonly bridge: NativeBridge;
  readonly platform: string;
  readonly title?: ReactNode;
  /** On the chat only: the rail's pages cover both panels. */
  readonly panels?: SidePanels;
  /** Beside the left button while the chat list, which holds its own, is closed. */
  readonly newChat?: { readonly onStart: () => void; readonly disabled: boolean };
})
{
  const { t } = useTranslation("app");
  const newChatLabel = t("sidebar.newChat");

  return (
    <WindowTitleBar
      bridge={bridge}
      className="bg-sidebar/70"
      contentClassName="justify-between px-2"
      platform={platform}
      testId="home-title-bar"
      {...(title === undefined ? {} : { centerContent: title })}
    >
      <div className="flex items-center gap-1">
        {panels !== undefined && <PanelToggle side="left" open={panels.chatList.open} onToggle={panels.chatList.toggle} />}
        {panels !== undefined && !panels.chatList.open && newChat !== undefined && (
          <Button
            aria-label={newChatLabel}
            className="size-8 text-muted-foreground duration-150 animate-in fade-in-0 hover:text-foreground motion-reduce:animate-none"
            data-testid="title-new-chat"
            disabled={newChat.disabled}
            size="icon"
            title={newChatLabel}
            type="button"
            variant="ghost"
            onClick={newChat.onStart}
          >
            <SquarePen aria-hidden="true" />
          </Button>
        )}
      </div>
      <div className="flex items-center gap-1">
        <AppUpdateIndicator browser={bridge} className="mr-1" />
        <ThemeMenu />
        {panels !== undefined && <PanelToggle side="right" open={panels.inspector.open} onToggle={panels.inspector.toggle} />}
      </div>
    </WindowTitleBar>
  );
}
