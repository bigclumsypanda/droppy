import { type KeyboardEvent, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "@/Views/Components/Ui/button";
import { cn } from "@/Views/Lib/Cn/cn";
import { ShortcutKeys } from "@/Views/Models/Launcher/ShortcutKeys";

/** Esc keeps the old shortcut. With `pick="key"` it takes one key by its place on the keyboard (a modifier alone too). */
export function ShortcutRecorder({ value, onChange, labelId, pick = "shortcut", caption, label, className }: {
  readonly value: string;
  readonly onChange: (shortcut: string) => void;
  readonly labelId?: string;
  readonly pick?: "shortcut" | "key";
  readonly caption?: ReactNode;
  /** Names the button when its caption is a sign. */
  readonly label?: string;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const [recording, setRecording] = useState(false);

  const keyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (!recording) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (event.key === "Escape") {
      setRecording(false);

      return;
    }

    const shortcut = pick === "key" ? ShortcutKeys.keyOf(event) : ShortcutKeys.fromPress(event);

    if (shortcut !== null) {
      setRecording(false);
      onChange(shortcut);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className={cn(pick === "key" ? "h-9 justify-center gap-1.5" : "h-9 min-w-48 justify-center gap-1.5", className)}
      aria-labelledby={labelId}
      aria-label={label}
      title={label}
      data-testid={pick === "key" ? "summon-knock-pick" : "summon-shortcut"}
      onClick={() => setRecording((now) => !now)}
      onKeyDown={keyDown}
      onBlur={() => setRecording(false)}
    >
      {recording && <span className="text-muted-foreground" aria-live="polite">{t("summon.pressKeys")}</span>}
      {!recording && caption !== undefined && caption}
      {!recording && caption === undefined && ShortcutKeys.caps(value).map((cap) => <kbd key={cap} className="rounded border bg-muted px-1.5 py-0.5 font-sans text-xs">{cap}</kbd>)}
    </Button>
  );
}
