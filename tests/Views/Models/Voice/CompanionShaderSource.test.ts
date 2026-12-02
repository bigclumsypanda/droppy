import { describe, expect, it } from "vitest";

import { CompanionShaderSource } from "@/Views/Models/Voice/CompanionShaderSource";
import { COMPANION_BUILDS, COMPANION_HAIR_FITS, COMPANION_HAT_FITS, COMPANION_OUTFIT_FITS } from "@/Views/Models/Voice/Config/CompanionWardrobeConfig";
import type { CompanionProgramParts } from "@/Views/Models/Voice/Interfaces/CompanionProgramParts";

/** The wardrobe's distance fields; a program may hold only those its look wears. */
const ITEMS = [
  "leaf",
  "ribbon",
  "cap",
  "crown",
  "flower",
  "beanie",
  "party",
  "tophat",
  "fedora",
  "derby",
  "cowboy",
  "chef",
  "propeller",
  "cone",
  "tinfoil",
  "clown",
  "scarf",
  "cape",
  "headphones",
  "chain",
  "tuxedo",
  "hoodie",
  "bandana",
  "lei",
  "ruff",
] as const;

/** The source as the shader compiler sees it once its `#if`s are settled: the lines it keeps. */
function preprocessed(source: string): string
{
  const defines = new Map<string, number>();
  // One entry per open `#if`: whether its lines are kept now, and whether a branch of it was taken already.
  const open: { keep: boolean; taken: boolean }[] = [];
  const kept: string[] = [];

  // Conditions are comparisons of a define with a number, joined by `&&` and those by `||`.
  const compare = (term: string, condition: string): boolean => {
    const [, name = "", operator = "", number = ""] = /^\s*([A-Z]+)\s*(==|!=|>=|>)\s*(\d+)\s*$/u.exec(term) ?? [];
    const value = defines.get(name);

    if (value === undefined) {
      throw new Error(`a condition the test cannot settle: ${condition}`);
    }

    const against = Number(number);
    const comparisons: Readonly<Record<string, boolean>> = { "==": value === against, "!=": value !== against, ">=": value >= against, ">": value > against };

    return comparisons[operator] ?? false;
  };

  const holds = (condition: string): boolean => condition.split("||").some((either) => either.split("&&").every((term) => compare(term, condition)));

  for (const line of source.split("\n")) {
    const directive = /^\s*#(define|if|elif|else|endif)\b\s*(.*)$/u.exec(line);
    const outer = open.slice(0, -1).every((level) => level.keep);
    const level = open.at(-1);

    if (directive === null) {
      if (open.every((each) => each.keep)) {
        kept.push(line);
      }
    } else if (directive[1] === "define") {
      const [name = "", value = ""] = (directive[2] ?? "").split(/\s+/u);

      defines.set(name, Number(value));
    } else if (directive[1] === "if") {
      const keep = open.every((each) => each.keep) && holds(directive[2] ?? "");

      open.push({ keep, taken: keep });
    } else if (level === undefined) {
      throw new Error(`#${directive[1]} without #if`);
    } else if (directive[1] === "endif") {
      open.pop();
    } else {
      const keep = outer && !level.taken && (directive[1] === "else" || holds(directive[2] ?? ""));

      level.keep = keep;
      level.taken ||= keep;
    }
  }

  if (open.length > 0) {
    throw new Error("an #if is never closed");
  }

  return kept.join("\n");
}

function count(text: string, part: string): number
{
  return text.split(part).length - 1;
}

describe("CompanionShaderSource", () => {
  const hats = Object.values(COMPANION_HAT_FITS).map((fit) => fit.code);
  const hairs = Object.values(COMPANION_HAIR_FITS).map((fit) => fit.code);
  const outfits = Object.values(COMPANION_OUTFIT_FITS).map((fit) => fit.code);
  const bodies = [...new Set(Object.values(COMPANION_BUILDS).map((build) => build.body))];

  // Every hat, hairstyle and outfit on every body, each worn with something in another place (all of them together are
  // too many programs to preprocess in a test; what one place holds does not depend on what another does).
  const every: CompanionProgramParts[] = bodies.flatMap((body) => [
    ...hats.map((hat, index) => ({ body, hat, hair: 0, outfit: outfits[index % outfits.length] ?? 0 })),
    ...hairs.map((hair, index) => ({ body, hat: 0, hair, outfit: outfits[(index * 3) % outfits.length] ?? 0 })),
    ...outfits.map((outfit, index) => ({ body, hat: hats[(index * 2) % hats.length] ?? 0, hair: hairs[index % hairs.length] ?? 0, outfit })),
  ]);

  it("writes a whole shader for every body with every hat, hairstyle and outfit worn together", () => {
    for (const parts of every) {
      const source = preprocessed(CompanionShaderSource.fragment(parts));

      expect(count(source, "{"), CompanionShaderSource.key(parts)).toBe(count(source, "}"));
      expect(count(source, "("), CompanionShaderSource.key(parts)).toBe(count(source, ")"));
      expect(source).toContain("void main()");
      expect(source).not.toContain("`");
      expect(source).not.toContain("${");
      expect(source).not.toContain("undefined");
      expect(source).not.toContain("NaN");
      // One body, and only what that body is made of.
      expect(count(source, "float figure(vec3 at)")).toBe(1);
      expect(source.includes("float roundBox(")).toBe(parts.body === 1 || parts.body === 2);
      expect(source.includes("float star5(")).toBe(parts.body === 3);

      // Every distance field a program calls is one it holds.
      for (const item of ITEMS) {
        const defined = source.includes(`float ${item}(vec3 at`);
        const called = count(source, `${item}(`) > (defined ? 1 : 0);

        expect(!called || defined, `${item} in ${CompanionShaderSource.key(parts)}`).toBe(true);
      }
    }
  });

  it("keeps a program as small as what its look wears", () => {
    const bare = preprocessed(CompanionShaderSource.fragment({ body: 0, hat: 0, hair: 0, outfit: 0 }));
    const dressed = preprocessed(CompanionShaderSource.fragment({ body: 0, hat: COMPANION_HAT_FITS.beanie.code, hair: COMPANION_HAIR_FITS.ponytail.code, outfit: COMPANION_OUTFIT_FITS.cape.code }));

    for (const item of ITEMS) {
      expect(bare).not.toContain(`float ${item}(`);
    }

    expect(bare).not.toContain("worn(");
    expect(ITEMS.filter((item) => dressed.includes(`float ${item}(`))).toEqual(["beanie", "cape"]);

    // The whole wardrobe in one program is what a GPU's compiler choked on: no program holds more than one hat
    // and one outfit (a tuxedo's bow tie is the ribbon's), nor another animal's parts.
    const bareOf = new Map(bodies.map((body) => [body, preprocessed(CompanionShaderSource.fragment({ body, hat: 0, hair: 0, outfit: 0 })).length]));

    for (const parts of every) {
      const source = preprocessed(CompanionShaderSource.fragment(parts));

      expect(ITEMS.filter((item) => source.includes(`float ${item}(`)).length, CompanionShaderSource.key(parts)).toBeLessThanOrEqual(parts.outfit === COMPANION_OUTFIT_FITS.tuxedo.code ? 3 : 2);
      expect(count(source, "float animal(vec3 at"), CompanionShaderSource.key(parts)).toBe(parts.body >= 4 ? 1 : 0);
      expect(source.length).toBeLessThan((bareOf.get(parts.body) ?? 0) + 6500);
    }
  });

  it("names a program by its body and what is worn, and writes nothing but whole numbers into the source", () => {
    expect(CompanionShaderSource.key({ body: 1, hat: 3, hair: 0, outfit: 2 })).toBe("1.3.0.2");
    expect(CompanionShaderSource.fragment({ body: 0.5, hat: 1.5, hair: -2, outfit: Number.NaN })).toContain("#define FIGURE 0\n#define HAT 0\n#define HAIR 0\n#define OUTFIT 0\n");
  });
});
