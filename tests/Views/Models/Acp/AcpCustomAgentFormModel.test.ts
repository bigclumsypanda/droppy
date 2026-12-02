import { describe, expect, it } from "vitest";

import { AcpCustomAgentFormModel } from "@/Views/Models/Acp/AcpCustomAgentFormModel";

const AGENT = { id: "custom-form-1", name: "My agent", command: "my-agent", args: ["--acp"], env: { MODE: "fast" }, updatedAt: "2026-11-29T00:00:00.000Z" };

describe("AcpCustomAgentFormModel", () => {
  it("reads arguments and variables one per line, and says what is missing", () => {
    const state = { ...AcpCustomAgentFormModel.empty(), name: " My agent ", command: "my-agent", args: "--acp\n\n--model fast ", env: "MODE=fast\nKEY=a=b" };
    const made = AcpCustomAgentFormModel.toAgent(state, () => "uuid-1", "2026-11-29T00:00:00.000Z");

    expect(made).toEqual({
      agent: { id: "custom-uuid-1", name: "My agent", command: "my-agent", args: ["--acp", "--model fast"], env: { MODE: "fast", KEY: "a=b" }, updatedAt: "2026-11-29T00:00:00.000Z" },
    });

    expect(AcpCustomAgentFormModel.toAgent({ ...state, name: "" }, () => "x", "")).toEqual({ error: "acp.page.form.needName" });
    expect(AcpCustomAgentFormModel.toAgent({ ...state, command: " " }, () => "x", "")).toEqual({ error: "acp.page.form.needCommand" });
    expect(AcpCustomAgentFormModel.toAgent({ ...state, env: "novalue" }, () => "x", "")).toEqual({ error: "acp.page.form.badEnv" });
    expect(AcpCustomAgentFormModel.from(AGENT)).toMatchObject({ args: "--acp", env: "MODE=fast" });
  });
});
