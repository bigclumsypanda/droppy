import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { SAY_LANGUAGES } from "@/Application/Agents/Config/PresentationToolConfig";

function rustList(source: string, name: string): readonly string[]
{
  const start = source.indexOf(`const ${name}`);
  const block = source.slice(start, source.indexOf("];", start));

  return [...block.matchAll(/"([a-z]+)"/gu)].map((match) => match[1]!);
}

describe("SAY_LANGUAGES", () => {
  const catalog = readFileSync("src-tauri/src/speech/catalog.rs", "utf8");

  it("names every language a voice speaks, in order", () => {
    expect(SAY_LANGUAGES).toEqual([...rustList(catalog, "OMNI_LANGUAGES")].sort());
    expect(SAY_LANGUAGES).toEqual(expect.arrayContaining([...rustList(catalog, "SUPERTONIC_LANGUAGES")]));
  });
});
