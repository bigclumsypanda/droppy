import { Check, Keyboard, Mic, MonitorUp, MousePointerClick } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import type { SystemAccessPort } from "@/Application/Ports/Interfaces/SystemAccessPort";
import type { SystemAccessState } from "@/Application/Ports/Interfaces/SystemAccessState";
import type { SystemAccess } from "@/Application/Ports/Types/SystemAccess";
import { Button } from "@/Views/Components/Ui/button";
import { cn } from "@/Views/Lib/Cn/cn";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

const ICONS: Record<SystemAccess, ReactNode> = {
  microphone: <Mic className="size-4" />,
  screenRecording: <MonitorUp className="size-4" />,
  accessibility: <MousePointerClick className="size-4" />,
  inputMonitoring: <Keyboard className="size-4" />,
};

function AccessRow({ state, onAsk }: { readonly state: SystemAccessState; readonly onAsk: (access: SystemAccess) => void })
{
  const { t } = useTranslation("onboarding");
  const granted = state.grant === "granted";

  return (
    <li
      className={cn("flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border bg-card p-4", granted && "bg-card/60")}
      data-testid={`setup-access-${state.access}`}
    >
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground/85">{ICONS[state.access]}</span>
      <span className="flex min-w-48 flex-1 flex-col gap-0.5">
        <span className="text-base font-semibold" id={`setup-access-${state.access}-title`}>{t(`access.items.${state.access}.title`)}</span>
        <span className="text-sm text-muted-foreground">{t(`access.items.${state.access}.description`)}</span>
      </span>
      {granted && (
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Check aria-hidden="true" className="size-4 text-primary" />
          {t("access.granted")}
        </span>
      )}
      {!granted && (
        <Button
          type="button"
          size="sm"
          variant={state.grant === "notAsked" ? "default" : "outline"}
          aria-describedby={`setup-access-${state.access}-title`}
          onClick={() => onAsk(state.access)}
        >
          {t(state.grant === "notAsked" ? "access.allow" : "access.openSettings")}
        </Button>
      )}
    </li>
  );
}

/** Each switch lives in the system's settings; the list reads them again on its own while it is shown. */
export function SystemAccessStep({ port, states }: { readonly port: SystemAccessPort; readonly states: readonly SystemAccessState[] })
{
  const { t } = useTranslation("onboarding");
  const { notify } = useNotifications();
  const [askedScreen, setAskedScreen] = useState(false);
  const missing = states.filter((state) => state.grant !== "granted").length;
  const screenMissing = states.some((state) => state.access === "screenRecording" && state.grant !== "granted");

  const ask = (access: SystemAccess): void => {
    if (access === "screenRecording") {
      setAskedScreen(true);
    }

    void port.askSystemAccess(access).catch((error: unknown) => notify(error instanceof Error ? error.message : String(error), { tone: "error" }));
  };

  const restart = (): void => {
    void port.restartForSystemAccess().catch((error: unknown) => notify(error instanceof Error ? error.message : String(error), { tone: "error" }));
  };

  return (
    <div className="flex flex-col gap-4" data-testid="setup-access">
      <p className="text-sm" role="status" aria-live="polite">
        {missing === 0 ? t("access.allGranted") : t("access.missing", { count: missing })}
      </p>
      <ul className="flex flex-col gap-2">
        {states.map((state) => <AccessRow key={state.access} state={state} onAsk={ask} />)}
      </ul>
      {askedScreen && screenMissing && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed p-4" data-testid="setup-access-restart">
          <p className="max-w-xl text-sm text-muted-foreground">{t("access.restartHint")}</p>
          <Button type="button" size="sm" variant="outline" onClick={restart}>{t("access.restart")}</Button>
        </div>
      )}
    </div>
  );
}
