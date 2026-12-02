import { AudioLines, Gauge, History, type LucideIcon, Settings2, Volume1, Volume2, VolumeX } from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";

import type { AgentBackground } from "@/Application/Agents/Models/AgentBackground";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import { SPEECH_SPEED } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { ScrollArea } from "@/Views/Components/Ui/scroll-area";
import { Slider } from "@/Views/Components/Ui/slider";
import { Switch } from "@/Views/Components/Ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/Views/Components/Ui/tooltip";
import { AudioDeviceChoice } from "@/Views/Components/Voice/AudioDeviceChoice";
import { InspectorSection, StatusDot } from "@/Views/Components/Voice/InspectorSection";
import { InspectorBackgroundSection } from "@/Views/Containers/Voice/InspectorBackgroundSection";
import { InspectorMcpSection } from "@/Views/Containers/Voice/InspectorMcpSection";
import { useAudioDevices } from "@/Views/Hooks/Voice/useAudioDevices";
import { cn } from "@/Views/Lib/Cn/cn";
import type { ContextUse } from "@/Views/Models/Chat/Interfaces/ContextUse";
import { WHITEBOARD_KIND_ICONS } from "@/Views/Models/Voice/Config/WhiteboardKindIcons";
import type { Whiteboard } from "@/Views/Models/Voice/Interfaces/Whiteboard";
import type { WhiteboardsState } from "@/Views/Models/Voice/Interfaces/WhiteboardsState";
import type { SpeechSettingsStore } from "@/Views/Models/Voice/SpeechSettingsStore";
import { WhiteboardItemReader } from "@/Views/Models/Voice/WhiteboardItemReader";

export function ConversationInspector({ context, mcp, mcpMuted = [], onMuteMcp, agentMcp, background, speechSettings, whiteboards, onOpenVoiceSettings }: {
  readonly context: ContextUse;
  readonly mcp: RemoteMcpSnapshot;
  readonly mcpMuted?: readonly string[];
  readonly onMuteMcp?: ((serverId: string, muted: boolean) => void) | undefined;
  readonly agentMcp?: ReactNode;
  readonly background?: AgentBackground | undefined;
  readonly speechSettings: SpeechSettingsStore;
  readonly whiteboards: WhiteboardsState;
  readonly onOpenVoiceSettings: () => void;
})
{
  const { t } = useTranslation("voice");
  const percent = Math.round(context.load * 100);

  return (
    <aside className="flex h-full w-full flex-col bg-sidebar/40" aria-label={t("inspector.label")} data-testid="conversation-inspector">
      <VoiceSection settings={speechSettings} onOpenVoiceSettings={onOpenVoiceSettings} />
      <InspectorSection icon={<Gauge aria-hidden="true" className="size-3.5" />} title={t("inspector.context")} detail={`${percent}%`}>
        <ContextMeter context={context} percent={percent} />
      </InspectorSection>
      <InspectorMcpSection mcp={mcp} muted={mcpMuted} onMute={onMuteMcp} />
      {agentMcp}
      {background !== undefined && <InspectorBackgroundSection background={background} />}
      <WhiteboardsSection whiteboards={whiteboards} />
    </aside>
  );
}

function ContextMeter({ context, percent }: { readonly context: ContextUse; readonly percent: number })
{
  const { t, i18n } = useTranslation("voice");
  const count = (tokens: number): string => tokens.toLocaleString(i18n.language);

  const numbers = context.window === null ? t("inspector.contextUnknown", { used: count(context.used) }) : t("inspector.contextUsed", {
    used: count(context.used),
    total: count(context.window),
  });

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          tabIndex={0}
          className="rounded-full py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          aria-valuetext={numbers}
          aria-label={t("inspector.context")}
        >
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full transition-[width,background-color] duration-700 ease-out", CONTEXT_TONES.find((tone) => context.load >= tone.from)?.className)}
              style={{ width: `${Math.max(2, percent)}%` }}
            />
          </div>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="tabular-nums">{numbers}</TooltipContent>
    </Tooltip>
  );
}

function WhiteboardsSection({ whiteboards }: { readonly whiteboards: WhiteboardsState })
{
  const { t } = useTranslation("voice");
  const latest = whiteboards.whiteboards.at(-1);
  const shownId = whiteboards.shown.whiteboard?.id ?? null;

  if (whiteboards.whiteboards.length === 0) {
    return null;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <h2 className="flex items-center gap-2 px-4 pb-2 pt-4 text-xs font-medium text-muted-foreground">
        <History aria-hidden="true" className="size-3.5" />
        <span className="flex-1">{t("inspector.history")}</span>
        <span className="tabular-nums text-foreground">{whiteboards.whiteboards.length}</span>
      </h2>
      <ScrollArea className="min-h-0 flex-1 [&_[data-slot=scroll-area-viewport]>div]:!block">
        {
          <ol className="flex flex-col gap-0.5 px-2 pb-3">
            {[...whiteboards.whiteboards].reverse().map((whiteboard) => (
              <WhiteboardRow
                key={whiteboard.id}
                whiteboard={whiteboard}
                shown={whiteboard.id === shownId}
                onSelect={() => whiteboards.show(whiteboard === latest ? null : whiteboard.id)}
              />
            ))}
          </ol>
        }
      </ScrollArea>
    </div>
  );
}

interface WhiteboardEntry
{
  readonly key: string;
  readonly icon: LucideIcon;
  readonly label: string;
}

function WhiteboardRow({ whiteboard, shown, onSelect }: { readonly whiteboard: Whiteboard; readonly shown: boolean; readonly onSelect: () => void })
{
  const { t } = useTranslation("voice");
  const title = whiteboard.title.length > 0 ? whiteboard.title : t("inspector.untitledWhiteboard");
  const entries = whiteboardEntries(whiteboard, (key) => t(key));
  const failed = whiteboard.calls.some((call) => call.state === "failed");

  return (
    <li className="duration-300 animate-in fade-in-0 slide-in-from-right-2">
      <button
        type="button"
        aria-current={shown ? "true" : undefined}
        onClick={onSelect}
        className={cn(
          "flex w-full flex-col gap-1 rounded-lg px-2 py-1.5 text-left outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring",
          shown && "bg-accent",
        )}
      >
        <span className="flex items-center gap-2 text-xs">
          <span className="grid size-5 shrink-0 place-items-center rounded-md bg-muted text-[10px] font-medium tabular-nums text-muted-foreground">{whiteboard.number}</span>
          <span className="min-w-0 flex-1 truncate font-medium" title={title}>{title}</span>
          {whiteboard.live && <StatusDot state="running" />}
          {!whiteboard.live && failed && <StatusDot state="failed" />}
        </span>
        {shown && entries.length > 0 && (
          <span className="ml-7 flex flex-col gap-0.5">
            {entries.map((entry) => (
              <span key={entry.key} className="flex h-5 items-center gap-2 text-[11px] text-muted-foreground duration-300 animate-in fade-in-0">
                <entry.icon aria-hidden="true" className="size-3 shrink-0" />
                <span className="min-w-0 flex-1 truncate" title={entry.label}>{entry.label}</span>
              </span>
            ))}
          </span>
        )}
        {!shown && entries.length > 0 && (
          <span className="ml-7 flex items-center gap-1.5 text-muted-foreground" aria-label={entries.map((entry) => entry.label).join(", ")}>
            {entries.map((entry) => <entry.icon key={entry.key} aria-hidden="true" className="size-3 shrink-0" />)}
          </span>
        )}
      </button>
    </li>
  );
}

function whiteboardEntries(whiteboard: Whiteboard, t: (key: string) => string): readonly WhiteboardEntry[]
{
  const shown = whiteboard.items.map((item): WhiteboardEntry => ({
    key: item.id,
    icon: WHITEBOARD_KIND_ICONS[item.kind],
    label: WhiteboardItemReader.label(item) ?? t(`inspector.kinds.${item.kind}`),
  }));

  const said = whiteboard.said.replace(/\s+/gu, " ").trim();

  return said.length === 0 ? shown : [...shown, { key: "said", icon: AudioLines, label: said }];
}

/**
 * The volume changes at once (also mid-sentence), the pace from the next sentence, listening again from the next
 * answer, and being cut off by the user's voice from the next turn.
 */
function VoiceSection({ settings, onOpenVoiceSettings }: { readonly settings: SpeechSettingsStore; readonly onOpenVoiceSettings: () => void })
{
  const { t } = useTranslation("voice");
  const preference = useSyncExternalStore((listener) => settings.subscribe(listener), () => settings.current);
  const percent = Math.round(preference.volume * 100);
  const devices = useAudioDevices();
  let Icon = Volume2;

  if (preference.volume === 0) {
    Icon = VolumeX;
  } else if (preference.volume < 0.5) {
    Icon = Volume1;
  }

  return (
    <section className="border-b px-4 py-3.5">
      <h2 className="mb-2 flex h-6 items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon aria-hidden="true" className="size-3.5" />
        <span className="flex-1">{t("inspector.voice")}</span>
        <button
          type="button"
          className="-mr-1.5 grid size-6 place-items-center rounded-md outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t("inspector.openVoiceSettings")}
          title={t("inspector.openVoiceSettings")}
          onClick={onOpenVoiceSettings}
        >
          <Settings2 aria-hidden="true" className="size-3.5" />
        </button>
      </h2>
      <div className="flex flex-col gap-2.5">
        <VoiceDial
          label={t("inspector.volume")}
          value={percent}
          range={{ min: 0, max: 100, step: 5 }}
          text={`${percent}%`}
          onChange={(next) => void settings.update({ volume: next / 100 })}
        />
        <VoiceDial label={t("settings.speed")} value={preference.speed} range={SPEECH_SPEED} text={`${preference.speed.toFixed(2)}×`} onChange={(speed) => void settings.update({ speed })} />
        <InspectorField label={t("devices.input")}>
          <AudioDeviceChoice
            compact
            kind="input"
            label={t("devices.input")}
            devices={devices.inputs}
            value={preference.inputDevice}
            onChange={(inputDevice) => void settings.update({ inputDevice })}
          />
        </InspectorField>
        <InspectorField label={t("devices.output")}>
          <AudioDeviceChoice
            compact
            kind="output"
            label={t("devices.output")}
            devices={devices.outputs}
            value={preference.outputDevice}
            onChange={(outputDevice) => void settings.update({ outputDevice })}
          />
        </InspectorField>
        <label className="flex h-6 items-center gap-3 text-xs">
          <span className="min-w-0 flex-1 truncate" title={t("inspector.handsFreeHint")}>{t("inspector.handsFree")}</span>
          <Switch size="sm" checked={preference.autoListen} onCheckedChange={(autoListen) => void settings.update({ autoListen })} />
        </label>
        <label className="flex h-6 items-center gap-3 text-xs">
          <span className="min-w-0 flex-1 truncate" title={t("inspector.bargeInHint")}>{t("inspector.bargeIn")}</span>
          <Switch size="sm" checked={preference.bargeIn} onCheckedChange={(bargeIn) => void settings.update({ bargeIn })} />
        </label>
        <label className="flex h-6 items-center gap-3 text-xs">
          <span className="min-w-0 flex-1 truncate" title={t("floating.toggleHint")}>{t("floating.toggle")}</span>
          <Switch size="sm" checked={preference.floating} onCheckedChange={(floating) => void settings.update({ floating })} />
        </label>
      </div>
    </section>
  );
}

function InspectorField({ label, children }: { readonly label: string; readonly children: ReactNode })
{
  return (
    <div className="flex min-w-0 flex-col gap-1 pt-1">
      <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

function VoiceDial({ label, value, range, text, onChange }: {
  readonly label: string;
  readonly value: number;
  readonly range: { readonly min: number; readonly max: number; readonly step: number };
  readonly text: string;
  readonly onChange: (value: number) => void;
})
{
  return (
    <div className="flex h-6 items-center gap-3 text-xs">
      <span className="w-14 shrink-0 truncate">{label}</span>
      <Slider
        className="min-w-0 flex-1"
        min={range.min}
        max={range.max}
        step={range.step}
        value={[value]}
        aria-label={label}
        aria-valuetext={text}
        onValueChange={([next]) => next !== undefined && onChange(next)}
      />
      <span className="w-10 shrink-0 text-right tabular-nums text-muted-foreground">{text}</span>
    </div>
  );
}

const CONTEXT_TONES: readonly { readonly from: number; readonly className: string }[] = [
  { from: 0.9, className: "bg-destructive" },
  { from: 0.7, className: "bg-chart-4" },
  { from: 0, className: "bg-foreground/70" },
];
