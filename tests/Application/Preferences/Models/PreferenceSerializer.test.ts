import { describe, expect, it } from "vitest";

import type { AppPreferenceValue } from "@/Application/Preferences/Interfaces/AppPreferenceValue";
import { PreferenceSerializer } from "@/Application/Preferences/Models/PreferenceSerializer";

const V1: AppPreferenceValue = { version: 1, locale: "en", themeMode: "dark" };

describe("encodePreferenceValue", () => {
  it("round-trips every optional slot, including future window/layout fields", () => {
    const full: AppPreferenceValue = {
      version: 1,
      locale: "en",
      themeMode: "system",
      interfaceScale: 1.25,
      window: { width: 1280, height: 800, maximized: true },
      updates: { automatic: false },
      panelFolds: { list: true, properties: false, chat: true },
      workspaceLayout: { listSize: 20, propertiesSize: 25, chatSize: 40 },
      onboarding: { welcomeTour: 1, firstRunSetup: true, setup: 1 },
    };

    expect(PreferenceSerializer.decode(PreferenceSerializer.encode(full))).toEqual(full);
  });
});

describe("decodePreferenceValue — corruption and shape safety", () => {
  it("rejects malformed JSON", () => {
    expect(PreferenceSerializer.decode("{not json")).toBeNull();
    expect(PreferenceSerializer.decode("")).toBeNull();
  });

  it("rejects non-object payloads", () => {
    expect(PreferenceSerializer.decode('"hello"')).toBeNull();
    expect(PreferenceSerializer.decode("42")).toBeNull();
    expect(PreferenceSerializer.decode("null")).toBeNull();
  });

  it("drops a malformed welcome tour version without touching its siblings", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", onboarding: { welcomeTour: -1 } }))).toEqual({ version: 1, locale: "en" });
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", onboarding: { welcomeTour: 1.5 } }))).toEqual({ version: 1, locale: "en" });
  });

  it("drops a malformed first-run setup version", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", onboarding: { welcomeTour: 0, setup: -1 } }))).toEqual({ version: 1, locale: "en" });
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", onboarding: { welcomeTour: 0, setup: "1" } }))).toEqual({ version: 1, locale: "en" });
  });

  it("rejects an unknown future version without guessing", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 2, locale: "en", themeMode: "dark" }))).toBeNull();
  });

  it("drops invalid field values but keeps valid siblings", () => {
    const decoded = PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "de", themeMode: "light", window: "nope", interfaceScale: 4 }));
    expect(decoded).toEqual({ version: 1, themeMode: "light" });
  });

  it("keeps a known color set and drops one it does not know", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, colorSet: "gruvbox" }))).toEqual({ version: 1, colorSet: "gruvbox" });
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", colorSet: "neon" }))).toEqual({ version: 1, locale: "en" });
  });

  it("drops keys it does not know and keeps the rest", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({
      version: 1,
      locale: "en",
      themeMode: "dark",
      layerTree: { expandedIds: ["wall"], keepExpanded: true },
      drawingPanel: { side: "right" },
      editorLayout: { panels: { layers: { size: 26 } } },
      canvas: { snapping: true },
      sideRail: { compact: true },
    }))).toEqual({ version: 1, locale: "en", themeMode: "dark" });
  });

  it("drops unknown panel folds and a workspace layout with an unreadable size", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({
      version: 1,
      locale: "en",
      panelFolds: { layers: true, inspector: false, chat: true },
      workspaceLayout: { listSize: 140 },
    }))).toEqual({ version: 1, locale: "en" });

    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1, locale: "en", workspaceLayout: { chatSize: 30 } }))).toEqual({ version: 1, locale: "en", workspaceLayout: { chatSize: 30 } });
  });

  it("drops experiment switches this build does not know (Droppy's outline tracing too) and reads a payload without them as all off", () => {
    const droppy = { version: 1, locale: "en", experimental: { assistedVectorization: true, timeTravel: true, broken: "yes" } };

    expect(PreferenceSerializer.decode(JSON.stringify(droppy))).toEqual({ version: 1, locale: "en" });
    expect(PreferenceSerializer.decode(JSON.stringify(V1))?.experimental).toBeUndefined();
  });

  it("rejects a versioned payload with no usable fields", () => {
    expect(PreferenceSerializer.decode(JSON.stringify({ version: 1 }))).toBeNull();
  });
});

describe("migratePreferenceValue", () => {
  it("reads nothing from a payload without a version", () => {
    expect(PreferenceSerializer.migrate({ locale: "en", themeMode: "dark" })).toBeNull();
    expect(PreferenceSerializer.migrate({})).toBeNull();
  });
});
