/**
 * Every semantic state pair used as text or solid fill keeps WCAG-AA contrast in both themes and every color set
 * (computed from the real tokens), and UI chrome never hard-codes colors.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { COLOR_SETS } from "@/Application/Preferences/Config/ColorSets";

const INDEX_CSS_PATH = fileURLToPath(new URL("../../../../src/index.css", import.meta.url));

function readIndexCss(): string
{
  return readFileSync(INDEX_CSS_PATH, "utf8");
}

function extractBlock(css: string, selector: string): string
{
  const pattern = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{`);
  const match = pattern.exec(css);
  expect(match, `selector ${selector} must exist in index.css`).not.toBeNull();
  const open = css.indexOf("{", match!.index);
  const close = css.indexOf("}", open);

  return css.slice(open + 1, close);
}

interface OklchColor
{
  readonly l: number;
  readonly c: number;
  readonly h: number;
  readonly alpha: number | null;
}

function parseOklch(raw: string): OklchColor
{
  const trimmed = raw.trim();
  const match = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/.exec(trimmed);
  expect(match, `token value must be an oklch color: ${raw}`).not.toBeNull();
  const [, l, c, h, alpha] = match!;

  return {
    l: Number(l),
    c: Number(c),
    h: Number(h),
    alpha: alpha === undefined ? null : Number.parseFloat(alpha),
  };
}

function readColorSet(name: string): ReadonlyMap<string, number>
{
  const block = extractBlock(readIndexCss(), `[data-palette="${name}"]`);
  const numbers = new Map<string, number>();

  for (const match of block.matchAll(/--([a-z0-9-]+)\s*:\s*([\d.]+);/g)) {
    numbers.set(match[1]!, Number(match[2]));
  }

  expect(numbers.size, `color set ${name} must declare its numbers`).toBeGreaterThan(0);

  return numbers;
}

/** The value of a sum of products of plain numbers, which is all a token's `calc()` holds: `0.72 + 0.1 * 0.75`. */
function sumOfProducts(expression: string): number
{
  const terms = expression.replace(/\s+/g, "").replace(/-/g, "+-").split("+").filter((term) => term !== "");

  return terms.reduce((sum, term) => sum + term.split("*").reduce((product, factor) => product * Number(factor), 1), 0);
}

function resolveValue(value: string, colorSet: ReadonlyMap<string, number>): string
{
  const withNumbers = value.replace(/var\(--([a-z0-9-]+)\)/g, (whole, name: string) => String(colorSet.get(name) ?? whole));

  return withNumbers.replace(/calc\(([\d.\s+*-]+)\)/g, (_, expression: string) => String(Number(sumOfProducts(expression).toFixed(6))));
}

function parseTokens(selector: string, colorSet: ReadonlyMap<string, number>): ReadonlyMap<string, OklchColor>
{
  const css = readIndexCss();
  const block = extractBlock(css, selector);
  const tokens = new Map<string, OklchColor>();

  for (const match of block.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    const value = resolveValue(match[2]!.trim(), colorSet);

    if (value.startsWith("oklch(")) {
      tokens.set(match[1]!, parseOklch(value));
    }
  }

  return tokens;
}

function oklchToLinearSrgb(color: OklchColor): readonly [number, number, number]
{
  const radians = (color.h * Math.PI) / 180;
  const a = color.c * Math.cos(radians);
  const b = color.c * Math.sin(radians);
  const l_ = color.l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = color.l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = color.l - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const b_ = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  const clamp = (v: number): number => Math.min(1, Math.max(0, v));

  return [clamp(r), clamp(g), clamp(b_)];
}

function luminance(color: OklchColor): number
{
  const [r, g, b] = oklchToLinearSrgb(color);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: OklchColor, b: OklchColor): number
{
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];

  return (hi + 0.05) / (lo + 0.05);
}

/** Composited in linear sRGB, as WCAG luminance is (e.g. dark `bg-destructive/60`). */
function compositeContrast(foreground: OklchColor, background: OklchColor, alpha: number, text: OklchColor): number
{
  const [fr, fg, fb] = oklchToLinearSrgb(foreground);
  const [br, bg_, bb] = oklchToLinearSrgb(background);

  const composite: readonly [number, number, number] = [
    fr * alpha + br * (1 - alpha),
    fg * alpha + bg_ * (1 - alpha),
    fb * alpha + bb * (1 - alpha),
  ];

  const compositeLuminance = 0.2126 * composite[0] + 0.7152 * composite[1] + 0.0722 * composite[2];
  const textLuminance = luminance(text);
  const [hi, lo] = compositeLuminance >= textLuminance ? [compositeLuminance, textLuminance] : [textLuminance, compositeLuminance];

  return (hi + 0.05) / (lo + 0.05);
}

function requireOpaque(tokens: ReadonlyMap<string, OklchColor>, name: string): OklchColor
{
  const token = tokens.get(name);
  expect(token, `token --${name} must be defined`).toBeDefined();
  expect(token!.alpha, `token --${name} must be opaque`).toBeNull();

  return token!;
}

/** The surfaces that carry text and stand above the background; a color set may raise them all (`--lift`). */
const SURFACES = ["card", "popover", "secondary", "muted", "sidebar", "sidebar-accent"] as const;

interface ThemeTokens
{
  readonly background: OklchColor;
  readonly surfaces: ReadonlyMap<string, OklchColor>;
  readonly foreground: OklchColor;
  readonly mutedForeground: OklchColor;
  readonly primary: OklchColor;
  readonly primaryForeground: OklchColor;
  readonly accent: OklchColor;
  readonly accentForeground: OklchColor;
  readonly destructive: OklchColor;
  readonly destructiveForeground: OklchColor;
  readonly success: OklchColor;
  readonly successForeground: OklchColor;
  readonly warning: OklchColor;
  readonly warningForeground: OklchColor;
  readonly info: OklchColor;
  readonly infoForeground: OklchColor;
}

function readTheme(selector: string, colorSet: ReadonlyMap<string, number>): ThemeTokens
{
  const tokens = parseTokens(selector, colorSet);

  return {
    background: requireOpaque(tokens, "background"),
    surfaces: new Map(SURFACES.map((name) => [name, requireOpaque(tokens, name)])),
    foreground: requireOpaque(tokens, "foreground"),
    mutedForeground: requireOpaque(tokens, "muted-foreground"),
    primary: requireOpaque(tokens, "primary"),
    primaryForeground: requireOpaque(tokens, "primary-foreground"),
    accent: requireOpaque(tokens, "accent"),
    accentForeground: requireOpaque(tokens, "accent-foreground"),
    destructive: requireOpaque(tokens, "destructive"),
    destructiveForeground: requireOpaque(tokens, "destructive-foreground"),
    success: requireOpaque(tokens, "success"),
    successForeground: requireOpaque(tokens, "success-foreground"),
    warning: requireOpaque(tokens, "warning"),
    warningForeground: requireOpaque(tokens, "warning-foreground"),
    info: requireOpaque(tokens, "info"),
    infoForeground: requireOpaque(tokens, "info-foreground"),
  };
}

function assertPairsMeetThreshold(theme: ThemeTokens, threshold: number, label: string): void
{
  const background = theme.background;

  const checks: ReadonlyArray<readonly [string, number, number]> = [
    ["foreground/background", contrast(theme.foreground, background), threshold],
    ["muted-foreground/background", contrast(theme.mutedForeground, background), threshold],
    ["primary-foreground/primary", contrast(theme.primaryForeground, theme.primary), threshold],
    ["primary/background", contrast(theme.primary, background), threshold],
    ["accent-foreground/accent", contrast(theme.accentForeground, theme.accent), threshold],
    ["foreground/accent", contrast(theme.foreground, theme.accent), threshold],
    // Secondary text under the pointer: a hovered row keeps its caption readable.
    ["muted-foreground/accent", contrast(theme.mutedForeground, theme.accent), threshold],
    ...[...theme.surfaces].flatMap(([name, surface]): ReadonlyArray<readonly [string, number, number]> => [
      [`foreground/${name}`, contrast(theme.foreground, surface), threshold],
      [`muted-foreground/${name}`, contrast(theme.mutedForeground, surface), threshold],
    ]),
    ["destructive/background", contrast(theme.destructive, background), threshold],
    ["success/background", contrast(theme.success, background), threshold],
    ["warning/background", contrast(theme.warning, background), threshold],
    ["info/background", contrast(theme.info, background), threshold],
    // The dark theme draws solid destructive fills as `bg-destructive/60` over the background: the raw pair is ~2.77:1,
    // the composite the user sees ~4.55:1 (dark destructive L 0.68). Both are asserted.
    [
      "destructive-foreground/destructive",
      label.endsWith("light") ? contrast(theme.destructiveForeground, theme.destructive) : compositeContrast(theme.destructive, theme.background, 0.6, theme.destructiveForeground),
      threshold,
    ],
    ["success-foreground/success", contrast(theme.successForeground, theme.success), threshold],
    ["warning-foreground/warning", contrast(theme.warningForeground, theme.warning), threshold],
    ["info-foreground/info", contrast(theme.infoForeground, theme.info), threshold],
  ];

  for (const [pair, ratio, minimum] of checks) {
    expect(ratio, `${pair} must be >= ${minimum}:1 in ${label} (${ratio.toFixed(2)}:1)`).toBeGreaterThanOrEqual(minimum);
  }
}

describe("theme tokens", () => {
  it.each(COLOR_SETS)("keeps every text/state pair above WCAG AA in both themes of the %s set", (name) => {
    const colorSet = readColorSet(name);

    assertPairsMeetThreshold(readTheme(":root", colorSet), 4.5, `${name}, light`);
    assertPairsMeetThreshold(readTheme(".dark", colorSet), 4.5, `${name}, dark`);
  });
});

describe("UI chrome never hard-codes colors", () => {
  const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));

  const SKIPPED_FILES = new Set([
    // shadcn defaults are token-driven after the destructive fg normalisation.
    "src/Views/Components/Ui/button.tsx",
    "src/Views/Components/Ui/badge.tsx",
    // macOS paints the same traffic-light colors in every appearance: platform colors, not theme tokens.
    "src/Views/Layouts/Shell/Config/MacTrafficLightsConfig.ts",
  ]);

  const HEX_OR_RGB = /#(?:[0-9a-fA-F]{3,8})\b|\b(?:rgb|rgba|hsl|hsla)\(/;
  const SOURCE_DIRS = ["src/Views", "src/Shared"];

  function chromeFiles(): readonly string[]
  {
    const files: string[] = [];

    const walk = (dir: string): void => {
      for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        const relative = `${dir}/${entry.name}`;

        if (entry.isDirectory()) {
          walk(relative);
        } // Test files carry SVG artwork fixtures with arbitrary colors — those
        // are document content, not chrome — so they are excluded here.
        else if (/\.(tsx|ts|css)$/.test(entry.name) && !entry.name.includes(".test.")) {
          files.push(relative);
        }
      }
    };

    for (const dir of SOURCE_DIRS) {
      walk(dir);
    }

    return files;
  }

  it("has no hex/rgb/hsl literals in UI chrome sources", () => {
    const offenders: string[] = [];

    for (const file of chromeFiles()) {
      if (SKIPPED_FILES.has(file)) {
        continue;
      }

      const content = readFileSync(join(ROOT, file), "utf8");

      for (const [lineIndex, line] of content.split("\n").entries()) {
        if (HEX_OR_RGB.test(line)) {
          offenders.push(`${file}:${lineIndex + 1}: ${line.trim()}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it("has no Tailwind palette state colors outside the token layer", () => {
    const paletteClass = /(?:^|[\s"'])(?:bg|text|border|ring|from|via|to|stroke|fill)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+/;
    const offenders: string[] = [];

    for (const file of chromeFiles()) {
      if (!file.endsWith(".tsx")) {
        continue;
      }

      const content = readFileSync(join(ROOT, file), "utf8");

      for (const [lineIndex, line] of content.split("\n").entries()) {
        if (paletteClass.test(line)) {
          offenders.push(`${file}:${lineIndex + 1}: ${line.trim()}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
