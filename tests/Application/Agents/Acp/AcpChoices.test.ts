import type { SessionConfigOption } from "@agentclientprotocol/sdk/unstable";
import { describe, expect, it } from "vitest";

import { AcpChoices } from "@/Application/Agents/Acp/Models/AcpChoices";
import type { ChatModelCatalog } from "@/Application/Chat/Interfaces/ChatModelCatalog";
import type { ResolvedChatModel } from "@/Application/Chat/Interfaces/ResolvedChatModel";
import { SwitchingChatModelCatalog } from "@/Application/Chat/Models/SwitchingChatModelCatalog";

const OPTIONS = [
  {
    id: "model",
    name: "Model",
    category: "model",
    type: "select",
    currentValue: "default",
    options: [{ value: "default", name: "Default" }, { value: "sonnet", name: "Sonnet 5.5" }, { value: "haiku", name: "Haiku 5.5" }],
  },
  {
    id: "effort",
    name: "Effort",
    category: "thought_level",
    type: "select",
    currentValue: "medium",
    options: [{ value: "low", name: "Low" }, { value: "medium", name: "Medium" }, { value: "max", name: "Max" }],
  },
] as unknown as SessionConfigOption[];

describe("AcpChoices", () => {
  it("reads the agent's models and thinking levels from its session options", () => {
    const choices = AcpChoices.of(OPTIONS);

    expect(choices.get("model")?.options.map((option) => option.value)).toEqual(["default", "sonnet", "haiku"]);
    expect(choices.currentName("effort")).toBe("Medium");
    expect(AcpChoices.none().get("model")).toBeNull();
  });

  it("wants only a value the agent offers and has not chosen, and remembers what it took", () => {
    const choices = AcpChoices.of(OPTIONS);

    expect(choices.wanted("model", "haiku")).toBe("haiku");
    expect(choices.wanted("model", "default")).toBeNull();
    expect(choices.wanted("model", "gpt")).toBeNull();
    expect(choices.wanted("effort", null)).toBeNull();
    expect(choices.with("model", "haiku").currentName("model")).toBe("Haiku 5.5");
  });
});

describe("SwitchingChatModelCatalog", () => {
  function catalog(name: string, changes: Set<() => void>): ChatModelCatalog
  {
    return {
      list: () => Promise.resolve([{ displayName: name } as ResolvedChatModel]),
      subscribe: (listener) => {
        changes.add(listener);

        return () => changes.delete(listener);
      },
    };
  }

  it("lists the catalog the mode names, and tells the composer when the mode switched", async () => {
    let acp = false;
    const modeListeners = new Set<() => void>();

    const switching = new SwitchingChatModelCatalog({ own: catalog("DeepSeek", new Set()), acp: catalog("Sonnet", new Set()) }, {
      acpOn: () => acp,
      subscribe: (listener) => (modeListeners.add(listener), () => modeListeners.delete(listener)),
    });

    let told = 0;
    const unsubscribe = switching.subscribe(() => (told += 1));

    expect((await switching.list())[0]?.displayName).toBe("DeepSeek");

    // A setting that is not the mode changes nothing; the mode does.
    modeListeners.forEach((listener) => listener());
    acp = true;
    modeListeners.forEach((listener) => listener());

    expect(told).toBe(1);
    expect((await switching.list())[0]?.displayName).toBe("Sonnet");
    unsubscribe();
    expect(modeListeners.size).toBe(0);
  });
});
