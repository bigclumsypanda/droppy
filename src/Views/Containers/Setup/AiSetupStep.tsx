import { KeyRound, SquareTerminal } from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import type { AcpCustomAgents } from "@/Application/Agents/Acp/Models/AcpCustomAgents";
import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { RadioGroup, RadioGroupItem } from "@/Views/Components/Ui/radio-group";
import { AcpAgentSettings } from "@/Views/Containers/Acp/AcpAgentSettings";
import { PiProviderSettings } from "@/Views/Containers/Providers/PiProviderSettings";
import { cn } from "@/Views/Lib/Cn/cn";
import type { AcpSwitch } from "@/Views/Models/Chat/AcpSwitch";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

function WayCard({ value, icon, title, description, chosen }: { readonly value: string; readonly icon: ReactNode; readonly title: string; readonly description: string; readonly chosen: boolean })
{
  return (
    <label
      htmlFor={`setup-ai-${value}`}
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:bg-accent/40 has-focus-visible:ring-2 has-focus-visible:ring-ring",
        chosen && "border-primary/60 bg-accent/30",
      )}
      data-testid={`setup-ai-${value}`}
    >
      <RadioGroupItem id={`setup-ai-${value}`} value={value} className="mt-1" />
      <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground/85">{icon}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-base font-semibold">{title}</span>
        <span className="text-sm text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}

/** Choosing a way switches the mode at once. */
export function AiSetupStep({ settings, acpSwitch, providerRegistry, authPort, acp }: {
  readonly settings: SpeechSettingsStore;
  readonly acpSwitch: AcpSwitch;
  readonly providerRegistry: PiProviderRegistry;
  readonly authPort: PiAuthPort;
  readonly acp: { readonly catalog: AcpAgentCatalog; readonly host: AcpAgentHost; readonly custom: AcpCustomAgents };
})
{
  const { t } = useTranslation("onboarding");
  const { notify } = useNotifications();
  const state = useSyncExternalStore((listener) => acpSwitch.subscribe(listener), () => acpSwitch.state());
  const way = state === "on" || state === "starting" ? "acp" : "own";

  const choose = (value: string): void => {
    if (value === way || state === "stopping") {
      return;
    }

    void acpSwitch.toggle().catch((error: unknown) => notify(error instanceof Error ? error.message : String(error), { tone: "error" }));
  };

  return (
    <div className="flex flex-col gap-5">
      <RadioGroup value={way} onValueChange={choose} aria-label={t("ai.way")} className="grid gap-3 md:grid-cols-2">
        <WayCard value="own" icon={<KeyRound className="size-5" />} title={t("ai.own.title")} description={t("ai.own.description")} chosen={way === "own"} />
        <WayCard value="acp" icon={<SquareTerminal className="size-5" />} title={t("ai.acp.title")} description={t("ai.acp.description")} chosen={way === "acp"} />
      </RadioGroup>
      <div key={way} className="flex flex-col gap-5 duration-300 animate-in fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none">
        {way === "own" && <PiProviderSettings providerRegistry={providerRegistry} authPort={authPort} />}
        {way === "acp" && <AcpAgentSettings catalog={acp.catalog} host={acp.host} settings={settings} custom={acp.custom} />}
      </div>
    </div>
  );
}
