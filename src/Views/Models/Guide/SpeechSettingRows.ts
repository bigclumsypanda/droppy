import { ACP_DEFAULT_AGENT_ID } from "@/Application/Agents/Acp/Config/AcpAgentConfig";
import type { SettingsPage } from "@/Application/Agents/Types/SettingsPage";
import { BUILT_IN_COMPANION_PRESETS } from "@/Application/Preferences/Config/CompanionPresetConfig";
import { DETECT_LANGUAGE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";

import type { SettingsFacts } from "./Interfaces/SettingsFacts";
import { LauncherSettingRows } from "./LauncherSettingRows";
import { LookSettingRows } from "./LookSettingRows";
import { ObserverSettingRows } from "./ObserverSettingRows";
import { SettingWords } from "./SettingWords";
import { SpeechModelWords } from "./SpeechModelWords";
import type { SettingLine } from "./Types/SettingLine";

/**
 * Every field of the speech settings (most of what the rail's pages hold), under the page that shows it. Typed over every
 * field, so a new setting does not build without its line; built-in skills are told with the project's (`skillsOff`).
 */
export class SpeechSettingRows
{
  private static readonly ROWS: { readonly [Field in keyof SpeechPreference]: (facts: SettingsFacts) => readonly SettingLine[] } = {
    inputDevice: (facts) => [SpeechSettingRows.one("listening", "voice:devices.input", SpeechSettingRows.device(facts, facts.speech.inputDevice))],
    recognitionLanguage: (facts) => [SpeechSettingRows.one("listening", "voice:settings.language", SpeechSettingRows.language(facts.speech.recognitionLanguage))],
    autoListen: (facts) => [SpeechSettingRows.one("listening", "voice:inspector.handsFree", SettingWords.onOff(facts.speech.autoListen))],
    bargeIn: (facts) => [SpeechSettingRows.one("listening", "voice:inspector.bargeIn", SettingWords.onOff(facts.speech.bargeIn))],
    listenTimeoutMinutes: (facts) => [SpeechSettingRows.one("listening", "voice:settings.listenTimeout", SpeechSettingRows.timeout(facts.speech.listenTimeoutMinutes))],
    recognizerId: (facts) => [SpeechSettingRows.one("listening", "voice:settings.recognizerTitle", SpeechModelWords.recognizer(facts))],
    sendAudioToModel: (facts) => [SpeechSettingRows.one("listening", "voice:settings.sendAudio", SettingWords.onOff(facts.speech.sendAudioToModel))],
    listeningOn: (facts) => [SpeechSettingRows.one("listening", "app:guide.listeningSwitch", SettingWords.onOff(facts.speech.listeningOn))],
    voiceId: (facts) => [SpeechSettingRows.one("speaking", "voice:settings.voice", SpeechModelWords.voice(facts))],
    effect: (facts) => [SpeechSettingRows.one("speaking", "voice:effects.title", SettingWords.t(`voice:effects.names.${facts.speech.effect}`))],
    effectStrength: (facts) => facts.speech.effect === "none" ? [] : [SpeechSettingRows.one("speaking", "voice:effects.strength", SettingWords.percent(facts.speech.effectStrength))],
    speed: (facts) => [SpeechSettingRows.one("speaking", "voice:settings.speed", SettingWords.t("app:guide.pace", { value: facts.speech.speed }))],
    volume: (facts) => [SpeechSettingRows.one("speaking", "voice:inspector.volume", SettingWords.percent(facts.speech.volume))],
    outputDevice: (facts) => [SpeechSettingRows.one("speaking", "voice:devices.output", SpeechSettingRows.device(facts, facts.speech.outputDevice))],
    speakingOn: (facts) => [SpeechSettingRows.one("speaking", "app:guide.speakingSwitch", SettingWords.onOff(facts.speech.speakingOn))],
    look: (facts) => LookSettingRows.lines(facts.speech.look),
    name: (facts) => [SpeechSettingRows.one("droppy", "voice:persona.nameTitle", facts.speech.name)],
    instructions: (facts) => [SpeechSettingRows.one("droppy", "voice:persona.instructionsTitle", SpeechSettingRows.instructions(facts.speech.instructions))],
    companionPreset: (facts) => [SpeechSettingRows.one("droppy", "voice:look.panes.presets", SpeechSettingRows.preset(facts.speech.companionPreset))],
    bubble: (facts) => [SpeechSettingRows.one("droppy", "voice:persona.bubbleTitle", SettingWords.t(`voice:persona.bubbles.${facts.speech.bubble}`))],
    nameTag: (facts) => [SpeechSettingRows.one("droppy", "voice:persona.nameTagTitle", SettingWords.onOff(facts.speech.nameTag))],
    captions: (facts) => [SpeechSettingRows.one("droppy", "voice:persona.captionsTitle", SettingWords.onOff(facts.speech.captions))],
    opacity: (facts) => [SpeechSettingRows.opacity("voice:persona.opacityDroppy", facts.speech.opacity)],
    bubbleOpacity: (facts) => [SpeechSettingRows.opacity("voice:persona.opacityBubble", facts.speech.bubbleOpacity)],
    captionOpacity: (facts) => [SpeechSettingRows.opacity("voice:persona.opacityCaption", facts.speech.captionOpacity)],
    droppyPinned: (facts) => [SpeechSettingRows.one("droppy", "app:guide.pinned", SettingWords.onOff(facts.speech.droppyPinned))],
    droppySize: (facts) => [SpeechSettingRows.one("droppy", "app:guide.size", `${facts.speech.droppySize}%`)],
    interactions: (facts) =>
      (["tripleClick", "moved", "shaken", "resized"] as const).map((kind) => SpeechSettingRows.one("interaction", `voice:interaction.${kind}`, SettingWords.onOff(facts.speech.interactions[kind]))),
    launcher: (facts) => LauncherSettingRows.lines(facts.speech.launcher),
    floating: (facts) => [SpeechSettingRows.one("summon", "voice:floating.toggle", SettingWords.onOff(facts.speech.floating))],
    droppyRecorded: (facts) => [SpeechSettingRows.one("summon", "voice:floating.recorded", SettingWords.onOff(facts.speech.droppyRecorded))],
    observerSeconds: (facts) => [SpeechSettingRows.one("summon", "voice:summon.observerEvery", SettingWords.t("voice:summon.seconds", { count: facts.speech.observerSeconds }))],
    observer: (facts) => ObserverSettingRows.lines(facts.speech.observer),
    acpOn: (facts) => [SpeechSettingRows.one("ai", "app:guide.acpMode", SettingWords.onOff(facts.speech.acpOn))],
    acpAgent: (facts) => [SpeechSettingRows.one("ai", "app:acp.pick", SpeechSettingRows.agent(facts))],
    skillsOff: () => [],
  };

  static lines(facts: SettingsFacts): readonly SettingLine[]
  {
    return Object.values(SpeechSettingRows.ROWS).flatMap((row) => row(facts));
  }

  private static one(page: SettingsPage, label: string, value: string): SettingLine
  {
    return SettingWords.line(page, SettingWords.t(label), value);
  }

  private static opacity(label: string, value: number): SettingLine
  {
    return SettingWords.line("droppy", `${SettingWords.t("voice:persona.opacityTitle")}, ${SettingWords.t(label)}`, SettingWords.percent(value));
  }

  private static device(facts: SettingsFacts, id: string): string
  {
    if (id.length === 0) {
      return SettingWords.t("voice:devices.systemDefault");
    }

    return facts.devices.find((device) => device.id === id)?.label ?? SettingWords.t("app:guide.unknownDevice");
  }

  private static language(code: string): string
  {
    if (code === DETECT_LANGUAGE) {
      return SettingWords.t("voice:settings.languageAuto");
    }

    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  }

  private static timeout(minutes: number): string
  {
    return minutes === 0 ? SettingWords.t("voice:settings.listenTimeoutNever") : SettingWords.t("voice:settings.listenTimeoutMinutes", { count: minutes });
  }

  /** What a new chat wears. */
  private static preset(id: string | null): string
  {
    return BUILT_IN_COMPANION_PRESETS.find((preset) => preset.id === id)?.name ?? SettingWords.t("voice:presets.default");
  }

  /** The text is in the agent's instructions already. */
  private static instructions(text: string): string
  {
    return text.trim().length === 0 ? SettingWords.t("app:guide.none") : SettingWords.t("app:guide.instructionsSet", { count: text.length });
  }

  private static agent(facts: SettingsFacts): string
  {
    const id = facts.speech.acpAgent.length === 0 ? ACP_DEFAULT_AGENT_ID : facts.speech.acpAgent;
    const agent = facts.acpAgents.find((candidate) => candidate.id === id);

    if (agent === undefined) {
      return id;
    }

    return SettingWords.t(agent.installed ? "app:guide.acpAgentInstalled" : "app:guide.acpAgentMissing", { name: agent.title });
  }
}
