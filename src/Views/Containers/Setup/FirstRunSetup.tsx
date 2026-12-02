import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { AcpAgentCatalog } from "@/Application/Agents/Acp/Models/AcpAgentCatalog";
import type { AcpAgentHost } from "@/Application/Agents/Acp/Models/AcpAgentHost";
import type { AcpCustomAgents } from "@/Application/Agents/Acp/Models/AcpCustomAgents";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SystemAccessPort } from "@/Application/Ports/Interfaces/SystemAccessPort";
import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { SetupSteps } from "@/Views/Components/Setup/SetupSteps";
import { Button } from "@/Views/Components/Ui/button";
import { DroppyPage } from "@/Views/Containers/Voice/DroppyPage";
import { useSystemAccess } from "@/Views/Hooks/App/useSystemAccess";
import type { AcpSwitch } from "@/Views/Models/Chat/AcpSwitch";
import type { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";

import { AiSetupStep } from "./AiSetupStep";
import { SystemAccessStep } from "./SystemAccessStep";
import { VoiceSetupStep } from "./VoiceSetupStep";

const ACCESS_STEP = { id: "access", optional: true } as const;

const STEPS = [
  { id: "listening", optional: false },
  { id: "speaking", optional: false },
  { id: "look", optional: true },
  { id: "ai", optional: true },
] as const;

/**
 * The steps are the rail's own pages, and changes apply as they are made, so skipping a step keeps what was already
 * changed in it.
 */
export function FirstRunSetup({ speech, access, settings, loads, providerRegistry, authPort, acpSwitch, acp, onFinish }: {
  readonly speech: SpeechPort;
  /** A system that asks the user for the microphone, the screen and the input (macOS) gets a first step for them. */
  readonly access: SystemAccessPort;
  readonly settings: SpeechSettingsStore;
  readonly loads: SpeechModelLoads;
  readonly providerRegistry: PiProviderRegistry;
  readonly authPort: PiAuthPort;
  readonly acpSwitch: AcpSwitch;
  readonly acp: { readonly catalog: AcpAgentCatalog; readonly host: AcpAgentHost; readonly custom: AcpCustomAgents };
  readonly onFinish: () => void;
})
{
  const { t } = useTranslation("onboarding");
  const [step, setStep] = useState(0);
  const [voiceReady, setVoiceReady] = useState({ listening: false, speaking: false });
  const heading = useRef<HTMLHeadingElement | null>(null);
  const opened = useRef(false);
  // The access step is the first when there is one; a system that asks for nothing is not read again.
  const accessStates = useSystemAccess(access, step === 0);
  const steps = accessStates !== null && accessStates.length > 0 ? [ACCESS_STEP, ...STEPS] : STEPS;
  // A step after a voice step still to finish cannot be opened.
  const waiting = steps.findIndex((candidate) => (candidate.id === "listening" || candidate.id === "speaking") && !voiceReady[candidate.id]);
  const last = step === steps.length - 1;
  const current = steps[step] ?? steps[0];
  const voicePart = current.id === "listening" || current.id === "speaking" ? current.id : null;

  // A new step is read from its heading on; the first is not, so the window opens quietly.
  useEffect(() => {
    if (opened.current) {
      heading.current?.focus();
    }

    opened.current = true;
  }, [step]);

  const next = (): void => {
    if (last) {
      onFinish();
    } else {
      setStep(step + 1);
    }
  };

  const title = (
    <header className="flex flex-col gap-1">
      <h1 ref={heading} tabIndex={-1} className="text-xl font-semibold tracking-tight text-balance outline-none">{t(`${current.id}.title`)}</h1>
      <p className="max-w-3xl text-sm text-muted-foreground">{t(`${current.id}.description`)}</p>
    </header>
  );

  return (
    <section
      className="absolute inset-0 z-40 flex flex-col bg-background"
      aria-labelledby="first-run-setup-title"
      data-testid="first-run-setup"
    >
      <header className="overflow-hidden border-b [scrollbar-gutter:stable_both-edges]">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-3">
          <span className="text-sm font-semibold tracking-tight" id="first-run-setup-title">{t("title")}</span>
          <SetupSteps
            steps={steps.map((candidate) => ({ id: candidate.id, label: t(`steps.${candidate.id}`), optional: candidate.optional }))}
            current={step}
            reachable={waiting < 0 ? steps.length - 1 : waiting}
            onStep={setStep}
          />
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-gutter:stable_both-edges]">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-5 px-6 py-6">
          {voicePart === null && title}
          {accessStates !== null && current.id === "access" && <SystemAccessStep port={access} states={accessStates} />}
          {/* One element for both voice steps, so what was chosen on one stays while the other is open. */}
          {accessStates !== null && voicePart !== null && <VoiceSetupStep part={voicePart} heading={title} speech={speech} settings={settings} loads={loads} onReady={setVoiceReady} />}
          {current.id === "look" && <DroppyPage settings={settings} bare />}
          {current.id === "ai" && <AiSetupStep settings={settings} acpSwitch={acpSwitch} providerRegistry={providerRegistry} authPort={authPort} acp={acp} />}
        </div>
      </div>
      <footer className="overflow-hidden border-t [scrollbar-gutter:stable_both-edges]">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-6 py-3">
          <div>
            {step > 0 && (
              <Button type="button" variant="ghost" onClick={() => setStep(step - 1)} data-testid="setup-back">
                <ArrowLeft aria-hidden="true" className="size-4" />
                {t("actions.back")}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {current.optional && <Button type="button" variant="ghost" onClick={next} data-testid="setup-skip">{t("actions.skip")}</Button>}
            <Button type="button" disabled={accessStates === null || (voicePart !== null && !voiceReady[voicePart])} onClick={next} data-testid="setup-next">
              {t(last ? "actions.finish" : "actions.next")}
            </Button>
          </div>
        </div>
      </footer>
    </section>
  );
}
