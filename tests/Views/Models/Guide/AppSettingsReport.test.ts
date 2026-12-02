import { describe, expect, it } from "vitest";

import { SETTINGS_PAGES } from "@/Application/Agents/Config/SettingsToolConfig";
import { PROVIDER_KINDS } from "@/Application/Ports/Config/ProviderKinds";
import { COLOR_SETS } from "@/Application/Preferences/Config/ColorSets";
import {
  COMPANION_BUBBLES,
  COMPANION_FACEWEAR,
  COMPANION_HEADWEAR,
  COMPANION_OUTFITS,
  COMPANION_SHAPES,
  COMPANION_TINTS,
  DEFAULT_SPEECH_PREFERENCE,
} from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { THEME_MODES } from "@/Application/Preferences/Config/ThemeModes";
import { VOICE_EFFECTS } from "@/Application/Preferences/Config/VoiceEffectConfig";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import { CompanionCoats } from "@/Application/Preferences/Models/CompanionCoats";
import { ProjectRecordCodec } from "@/Application/Projects/Library/Models/ProjectRecordCodec";
import type { PiProviderSummary } from "@/Application/Providers/Pi/Types/PiProviderSummary";
import type { SpeechModelInfo } from "@/Application/Speech/Interfaces/SpeechModelInfo";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { AppSettingsReport } from "@/Views/Models/Guide/AppSettingsReport";
import type { AppSettingsSources } from "@/Views/Models/Guide/Interfaces/AppSettingsSources";

const chat = { profileId: "report-openai", modelId: "report-gpt", reasoningEffort: "high" as const };

const voices: SpeechModelInfo = {
  id: "supertonic-3",
  kind: "voice",
  title: "Supertonic 3 (fast, on the cpu)",
  languages: ["en"],
  sizeMb: 300,
  installed: true,
  languageChoice: false,
  engineMissing: false,
  engineSetup: false,
  gpu: false,
  runtimes: [{
    id: "directml:report-card",
    backend: "directMl",
    device: "Report Card 9000",
    vendor: "amd",
    integrated: false,
    api: "DirectML",
    memoryMb: 1,
    videoMemoryMb: 1,
    downloadMb: 0,
    ready: true,
  }],
  runtime: "directml:report-card",
  paced: true,
  voices: [{ id: "supertonic-3:0", name: "Ava", gender: "female" }],
};

const provider = {
  id: "report-openai",
  name: "Report OpenAI",
  kind: "openai",
  baseUrl: "https://api.example.test/v1",
  isDefault: true,
  catalogManaged: true,
  auth: { state: "configured", type: "api_key", source: "vault" },
  authMethods: [],
  models: [{ id: "report-gpt", name: "Report GPT", providerId: "report-openai", enabled: true }],
  selectedModelId: "report-gpt",
} as unknown as PiProviderSummary;

function project(): ProjectFile
{
  const blank = ProjectRecordCodec.blank("2026-12-02T00:00:00.000Z", "report-project", "Report site", "C:/report-site");

  return { ...blank, agentConfiguration: { ...blank.agentConfiguration, disabledTools: ["run_command", "web_search"], mutedMcpServers: ["report-files"] } };
}

function sources(speech: () => SpeechPreference, overrides: Partial<AppSettingsSources> = {}): AppSettingsSources
{
  return {
    speech,
    preferences: null,
    startup: {
      readStartup: () => Promise.resolve({ withSystem: true, inBackground: false }),
      writeStartup: () => Promise.reject(new Error("read only")),
      launchedHidden: () => Promise.resolve(false),
    },
    speechModels: { speechCatalog: () => Promise.resolve([voices]), speechRuntimes: () => Promise.resolve({ hardware: {} as never, recognizer: "auto", voice: "auto" }) },
    providers: { listProviders: () => Promise.resolve([provider]) },
    acpAgents: { list: () => Promise.resolve([]) },
    project,
    isHome: () => false,
    mcp: () => ({
      projectId: "report-project",
      servers: [{ serverId: "report-files", displayName: "files", status: "connected", registeredToolCount: 4 } as never],
      issues: [],
    }),
    skills: () => [{ name: "deploy", description: "Ship.", path: "C:/report-site/.agents/skills/deploy/SKILL.md", scope: "project" }],
    devices: () => Promise.resolve([{ id: "report-mic", label: "Desk microphone" }]),
    ...overrides,
  };
}

describe("AppSettingsReport", () => {
  it("tells every page under its name, in the app's own words", async () => {
    const speech: SpeechPreference = {
      ...DEFAULT_SPEECH_PREFERENCE,
      inputDevice: "report-mic",
      effect: "robot",
      look: { ...DEFAULT_SPEECH_PREFERENCE.look, shape: "chonk", coat: "tuxedo", head: "tophat" },
      launcher: {
        ...DEFAULT_SPEECH_PREFERENCE.launcher,
        prompts: [{ id: "p1", prompt: "Translate the selection", screenshot: true, enabled: true, summon: "shortcut", knockKey: "ctrl", knockTimes: 3, shortcut: "Ctrl+Alt+KeyT" }],
      },
      skillsOff: ["droppy-guide"],
    };

    const report = await new AppSettingsReport(sources(() => speech)).report(null, chat);

    for (const heading of ["# Listening", "# Speaking", "# Droppy", "# Interaction", "# Summon", "# Shortcuts", "# AI providers and ACP agents", "# This chat's project", "# Settings"]) {
      expect(report).toContain(heading);
    }

    expect(report).toContain("- Microphone: Desk microphone");
    expect(report).toContain("- Voice: Ava (Supertonic 3), runs on DirectML on Report Card 9000 (Automatic)");
    expect(report).toContain("- Effect: Robot");
    expect(report).toContain("- Body: Chonky cat");
    expect(report).toContain("- Coat: Tuxedo");
    expect(report).toContain("- Head: Top hat");
    expect(report).toContain("- Observer mode: Ctrl+Alt+C");
    expect(report).toContain("Prompt 1 (on, Ctrl+Alt+T, with a screenshot): Translate the selection");
    expect(report).toContain("- This chat's model: Report GPT from Report OpenAI");
    expect(report).toContain("- Reasoning effort: High");
    expect(report).toContain("Report OpenAI (OpenAI): Credential configured, models shown in chat: 1, default");
    expect(report).toContain("Commands — Run commands; Internet — Search the web");
    expect(report).toContain("files: connected, 4 tools, off for new chats");
    expect(report).toContain("droppy-guide (built in): off");
    expect(report).toContain("deploy (Project)");
    expect(report).toContain("- Start with the system: on");
    expect(report).not.toContain("api.example.test");
  });

  it("reads the settings again at each call", async () => {
    let speech: SpeechPreference = DEFAULT_SPEECH_PREFERENCE;
    const report = new AppSettingsReport(sources(() => speech));

    expect(await report.report("speaking", chat)).toContain("- Speed: 1×");

    speech = { ...speech, speed: 1.25 };

    expect(await report.report("speaking", chat)).toContain("- Speed: 1.25×");
  });

  it("tells the Settings page from the stored preferences", async () => {
    const preferences = { getThemeMode: () => Promise.resolve("dark"), getColorSet: () => Promise.resolve("gruvbox"), getInterfaceScale: () => Promise.resolve(1.25) } as unknown as PreferencesService;
    const report = await new AppSettingsReport(sources(() => DEFAULT_SPEECH_PREFERENCE, { preferences })).report("settings", chat);

    expect(report).toContain("- Theme: Dark");
    expect(report).toContain("- Colors: Gruvbox");
    expect(report).toContain("- Zoom: 125%");
  });

  it("has the app's words for every value a setting can take", async () => {
    const looks = [
      ...COMPANION_SHAPES.flatMap((shape) => [{ shape, coat: DEFAULT_SPEECH_PREFERENCE.look.coat }, ...CompanionCoats.of(shape).map((coat) => ({ shape, coat }))]),
      ...COMPANION_HEADWEAR.map((head) => ({ head })),
      ...COMPANION_FACEWEAR.map((face) => ({ face })),
      ...COMPANION_OUTFITS.map((outfit) => ({ outfit })),
      ...COMPANION_TINTS.map((tint) => ({ tint })),
    ];

    const speeches = [
      ...looks.map((look) => ({ ...DEFAULT_SPEECH_PREFERENCE, look: { ...DEFAULT_SPEECH_PREFERENCE.look, ...look } })),
      ...VOICE_EFFECTS.map((effect) => ({ ...DEFAULT_SPEECH_PREFERENCE, effect })),
      ...COMPANION_BUBBLES.map((bubble) => ({ ...DEFAULT_SPEECH_PREFERENCE, bubble })),
    ];

    for (const speech of speeches) {
      expect(await new AppSettingsReport(sources(() => speech)).report(null, chat)).not.toMatch(/\w+\.\w+\.\w+/u);
    }

    for (const kind of PROVIDER_KINDS) {
      const providers = { listProviders: () => Promise.resolve([{ ...provider, kind }]) };

      expect(await new AppSettingsReport(sources(() => DEFAULT_SPEECH_PREFERENCE, { providers })).report("ai", chat)).not.toContain("kinds.");
    }

    for (const reasoningEffort of ["none", "minimal", "low", "medium", "high", "xhigh", "max", null] as const) {
      expect(await new AppSettingsReport(sources(() => DEFAULT_SPEECH_PREFERENCE)).report("ai", { ...chat, reasoningEffort })).not.toContain("chat.reasoning");
    }

    for (const status of ["disconnected", "connecting", "connected", "reconnecting", "error"]) {
      const mcp = () => ({ projectId: null, servers: [{ serverId: "s", displayName: "s", status, registeredToolCount: 0 } as never], issues: [] });

      expect(await new AppSettingsReport(sources(() => DEFAULT_SPEECH_PREFERENCE, { mcp })).report("project", chat)).not.toContain("status.");
    }

    for (const theme of THEME_MODES) {
      const preferences = { getThemeMode: () => Promise.resolve(theme), getColorSet: () => Promise.resolve("iris"), getInterfaceScale: () => Promise.resolve(1) } as unknown as PreferencesService;

      expect(await new AppSettingsReport(sources(() => DEFAULT_SPEECH_PREFERENCE, { preferences })).report("settings", chat)).not.toContain("options.");
    }

    for (const colorSet of COLOR_SETS) {
      const preferences = { getThemeMode: () => Promise.resolve("light"), getColorSet: () => Promise.resolve(colorSet), getInterfaceScale: () => Promise.resolve(1) } as unknown as PreferencesService;

      expect(await new AppSettingsReport(sources(() => DEFAULT_SPEECH_PREFERENCE, { preferences })).report("settings", chat)).not.toContain("options.");
    }
  });

  it("tells only the page asked for", async () => {
    const report = await new AppSettingsReport(sources(() => DEFAULT_SPEECH_PREFERENCE)).report("interaction", chat);

    expect(report.split("\n")[0]).toBe("# Interaction");
    expect(report).not.toContain("# Speaking");
    expect(SETTINGS_PAGES).toContain("interaction");
  });
});
