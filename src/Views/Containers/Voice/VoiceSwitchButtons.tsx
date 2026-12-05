import { Loader2, type LucideIcon, Mic, MicOff, Volume2, VolumeOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import { useSpeechModelLoad } from "@/Views/Hooks/Voice/useSpeechModelLoad";
import { cn } from "@/Views/Lib/Cn/cn";
import type { SpeechModelLoads } from "@/Views/Models/Voice/SpeechModelLoads";
import type { VoiceSwitch } from "@/Views/Models/Voice/Types/VoiceSwitch";
import type { VoiceSwitchState } from "@/Views/Models/Voice/Types/VoiceSwitchState";
import type { VoiceSwitches } from "@/Views/Models/Voice/VoiceSwitches";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

/** Circumference of the 6-pixel ring. */
const RING = 2 * Math.PI * 6;

export function VoiceSwitchButtons({ switches, loads }: { readonly switches: VoiceSwitches; readonly loads: SpeechModelLoads })
{
  const { t } = useTranslation("voice");
  const { notify } = useNotifications();
  const listening = useSyncExternalStore((listener) => switches.subscribe(listener), () => switches.state("listening"));
  const speaking = useSyncExternalStore((listener) => switches.subscribe(listener), () => switches.state("speaking"));
  const recognizerLoad = useSpeechModelLoad(loads, "recognizer");
  const voiceLoad = useSpeechModelLoad(loads, "voice");

  const toggle = (which: VoiceSwitch): void => {
    void switches.toggle(which).catch((error: unknown) => {
      notify(t("switches.failed", { message: error instanceof Error ? error.message : String(error) }), { tone: "error" });
    });
  };

  return (
    <div role="group" aria-label={t("switches.label")} className="flex items-center gap-0.5 rounded-full border border-border/60 bg-muted/30 p-0.5" data-testid="voice-switches">
      <SwitchButton which="listening" state={listening} share={recognizerLoad?.share ?? null} icons={[Mic, MicOff]} onToggle={toggle} />
      <SwitchButton which="speaking" state={speaking} share={voiceLoad?.share ?? null} icons={[Volume2, VolumeOff]} onToggle={toggle} />
    </div>
  );
}

function SwitchButton({ which, state, share, icons, onToggle }: {
  readonly which: VoiceSwitch;
  readonly state: VoiceSwitchState;
  /** 0..1; null while not known yet. */
  readonly share: number | null;
  readonly icons: readonly [LucideIcon, LucideIcon];
  readonly onToggle: (which: VoiceSwitch) => void;
})
{
  const { t } = useTranslation("voice");
  const [OnIcon, OffIcon] = icons;
  const on = state === "on" || state === "starting";
  const turning = state === "starting" || state === "stopping";
  const percent = share === null ? null : Math.round(share * 100);
  const label = t(`switches.${which}`);
  let status = t(on ? "switches.on" : "switches.off", { what: label });

  if (state === "starting") {
    status = percent === null ? t("switches.loading", { what: label }) : t("switches.loadingPercent", { what: label, percent });
  }

  if (state === "stopping") {
    status = t("switches.unloading", { what: label });
  }

  return (
    <button
      type="button"
      aria-pressed={on}
      aria-busy={turning}
      aria-label={status}
      title={status}
      disabled={turning}
      className={cn(
        "flex h-7 items-center gap-1.5 rounded-full px-3 text-xs @max-[50rem]/header:px-2.5 font-medium text-muted-foreground outline-none transition-[background-color,color,box-shadow] duration-200 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-progress",
        on && "bg-background text-foreground shadow-xs",
      )}
      onClick={() => onToggle(which)}
      data-testid={`voice-switch-${which}`}
      data-state={state}
    >
      {state === "starting" && percent !== null && <LoadRing share={share ?? 0} />}
      {((state === "starting" && percent === null) || state === "stopping") && (
        <Loader2 aria-hidden="true" className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none @max-[50rem]/header:size-4" />
      )}
      {!turning
        && (on ? <OnIcon aria-hidden="true" className="size-3.5 shrink-0 @max-[50rem]/header:size-4" /> : <OffIcon aria-hidden="true" className="size-3.5 shrink-0 @max-[50rem]/header:size-4" />)}
      <span className="tabular-nums @max-[50rem]/header:sr-only">{state === "starting" && percent !== null ? t("switches.percent", { percent }) : label}</span>
    </button>
  );
}

function LoadRing({ share }: { readonly share: number })
{
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5 shrink-0 -rotate-90 @max-[50rem]/header:size-4">
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - Math.min(1, Math.max(0, share)))} />
    </svg>
  );
}
