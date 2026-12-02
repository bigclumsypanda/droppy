import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";

const ICONS = {
  left: { open: PanelLeftClose, closed: PanelLeftOpen },
  right: { open: PanelRightClose, closed: PanelRightOpen },
} as const;

/** The left one opens and closes the chat list, the right one the side panel beside the chat. */
export function PanelToggle({ side, open, onToggle }: { readonly side: "left" | "right"; readonly open: boolean; readonly onToggle: () => void })
{
  const { t } = useTranslation("app");
  const Icon = ICONS[side][open ? "open" : "closed"];
  const label = t(`panels.${side}.${open ? "hide" : "show"}`);

  return (
    <Button
      aria-label={label}
      aria-pressed={open}
      className="size-8 text-muted-foreground hover:text-foreground"
      data-testid={`panel-toggle-${side}`}
      size="icon"
      title={label}
      type="button"
      variant="ghost"
      onClick={onToggle}
    >
      <Icon aria-hidden="true" />
    </Button>
  );
}
