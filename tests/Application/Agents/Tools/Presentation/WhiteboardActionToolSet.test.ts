import { describe, expect, it } from "vitest";

import { WhiteboardActionToolSet } from "@/Application/Agents/Tools/Presentation/WhiteboardActionToolSet";

const [showAction] = WhiteboardActionToolSet.create();

function valid(input: Record<string, unknown>): boolean
{
  return showAction?.validate(input).ok === true;
}

describe("WhiteboardActionToolSet", () => {
  it("takes exactly one thing to do: a command, an https page or a sign-in to a server", () => {
    expect(valid({ title: "Install it", command: "npm install -g some-mcp" })).toBe(true);
    expect(valid({ title: "Make a token", url: "https://github.com/settings/tokens" })).toBe(true);
    expect(valid({ title: "Sign in", sign_in: "linear" })).toBe(true);

    expect(valid({ title: "Nothing" })).toBe(false);
    expect(valid({ title: "Both", command: "ls", url: "https://example.com" })).toBe(false);
  });

  it("opens only https pages and signs in only to a server name .mcp.json allows", () => {
    expect(valid({ title: "Plain", url: "http://example.com" })).toBe(false);
    expect(valid({ title: "Script", url: "javascript:alert(1)" })).toBe(false);
    expect(valid({ title: "Path", sign_in: "../linear" })).toBe(false);
  });
});
