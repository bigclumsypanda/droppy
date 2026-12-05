import { Bot, BotOff, Loader2 } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "@/Views/Lib/Cn/cn";
import type { AcpSwitch } from "@/Views/Models/Chat/AcpSwitch";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

export function AcpSwitchButton({ acp, title, failure, busy = false }: {
  readonly acp: AcpSwitch;
  readonly title: string;
  readonly failure: () => string | null;
  /** Droppy is working: the mode, which goes to another set of chats, waits until it is done. */
  readonly busy?: boolean;
})
{
  const { t } = useTranslation("app");
  const { notify } = useNotifications();
  const state = useSyncExternalStore((listener) => acp.subscribe(listener), () => acp.state());
  const on = state === "on" || state === "starting";
  const turning = state === "starting" || state === "stopping";
  const status = busy ? t("acp.busy") : t(`acp.${state}`, { agent: title });
  const Icon = on ? Bot : BotOff;
  const icon = "size-3.5 shrink-0 @max-[50rem]/header:size-4";

  const toggle = (): void => {
    void acp.toggle().catch((error: unknown) => {
      notify(t("acp.failed", { agent: title, message: failure() ?? (error instanceof Error ? error.message : String(error)) }), { tone: "error" });
    });
  };

  return (
    <div role="group" aria-label={t("acp.group")} className="flex items-center gap-0.5 rounded-full border border-border/60 bg-muted/30 p-0.5">
      <button
        type="button"
        aria-pressed={on}
        aria-busy={turning}
        aria-label={status}
        title={status}
        disabled={turning || busy}
        className={cn(
          "flex h-7 items-center gap-1.5 rounded-full px-3 text-xs @max-[50rem]/header:px-2.5 font-medium text-muted-foreground outline-none transition-[background-color,color,box-shadow] duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-progress disabled:opacity-50",
          on && "bg-background text-foreground shadow-xs",
        )}
        onClick={toggle}
        data-testid="acp-switch"
        data-state={state}
      >
        {turning ? <Loader2 aria-hidden="true" className={cn(icon, "animate-spin motion-reduce:animate-none")} /> : <Icon aria-hidden="true" className={icon} />}
        <span className="@max-[50rem]/header:sr-only">{t("acp.label")}</span>
      </button>
    </div>
  );
}
