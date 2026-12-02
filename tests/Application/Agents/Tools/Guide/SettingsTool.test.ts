import { describe, expect, it } from "vitest";

import type { AppSettingsSource } from "@/Application/Agents/Interfaces/AppSettingsSource";
import { SettingsTool } from "@/Application/Agents/Tools/Guide/SettingsTool";

const chat = { profileId: "openai-tool-test", modelId: "gpt-tool-test", reasoningEffort: null };

function source(asked: unknown[]): AppSettingsSource
{
  return {
    report: (page, told) => {
      asked.push({ page, told });

      return Promise.resolve(`report of ${page ?? "every page"}`);
    },
  };
}

describe("SettingsTool", () => {
  it("reports one page or every page for the turn's chat", async () => {
    const asked: unknown[] = [];
    const tool = SettingsTool.create(source(asked), chat, () => true);

    expect(await tool.handle({ page: "speaking" }, {} as never)).toEqual({ ok: true, summary: "report of speaking" });
    expect(await tool.handle({}, {} as never)).toEqual({ ok: true, summary: "report of every page" });
    expect(asked).toEqual([{ page: "speaking", told: chat }, { page: null, told: chat }]);
  });

  it("takes only the pages it names", () => {
    const tool = SettingsTool.create(source([]), chat, () => true);

    expect(tool.validate({ page: "listening" }).ok).toBe(true);
    expect(tool.validate({ page: "secrets" }).ok).toBe(false);
  });

  it("refuses while the guide is switched off, and reads nothing", async () => {
    const asked: unknown[] = [];
    const outcome = await SettingsTool.create(source(asked), chat, () => false).handle({ page: "ai" }, {} as never);

    expect(outcome.ok).toBe(false);
    expect(asked).toEqual([]);
  });
});
