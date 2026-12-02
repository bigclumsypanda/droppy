import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { SAY_EMOTIONS } from "@/Application/Agents/Config/PresentationToolConfig";

const ENGINE_PATH = fileURLToPath(new URL("../../voice-engines/omni-voice/engine.py", import.meta.url));

/** The engine's `MOODS` table as it is written: the feeling of a line by the mood recording that carries it. */
function engineMoods(): ReadonlyMap<string, string>
{
  const source = readFileSync(ENGINE_PATH, "utf8").replace(/\r\n/g, "\n");
  const table = /^MOODS = \{\n([\s\S]*?)\n\}/m.exec(source);

  expect(table, "engine.py must keep its MOODS table").not.toBeNull();

  return new Map([...(table?.[1] ?? "").matchAll(/"([a-z]+)":\s*"([a-z]+)"/g)].map((entry) => [entry[1] ?? "", entry[2] ?? ""]));
}

describe("the voice that speaks with feeling", () => {
  it("has a mood for every feeling the agent can say, so none is read in a plain voice by oversight", () => {
    const moods = engineMoods();

    expect(SAY_EMOTIONS.filter((emotion) => !moods.has(emotion))).toEqual([]);
  });
});
