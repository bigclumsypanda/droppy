// Must stay the first import: it runs before react-dom's one-time capability check.
import "@/Views/Lib/ReactPerformanceTracks/DisableReactPerformanceTracks";

import { type ReactNode, StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { InitialPreferencesLoader } from "@/Application/Preferences/Models/InitialPreferencesLoader";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { McpRuntimeFactory } from "@/Composition/McpRuntimeFactory";
import { NativeBridgeFactory } from "@/Composition/NativeBridgeFactory";
import { NativeRuntimeDetector } from "@/Composition/NativeRuntimeDetector";
import { PiRuntimeFactory } from "@/Infrastructure/Ai/Pi/Models/PiRuntimeFactory";
import { ModelCatalogAdapter } from "@/Infrastructure/Native/Tauri/Adapters/ModelCatalogAdapter";
import { WebReader } from "@/Infrastructure/Web/Models/WebReader";
import { AppBootstrap } from "@/Views/Layouts/AppBootstrap";
import { ErrorBoundary } from "@/Views/Layouts/ErrorBoundary";
import { NativeContextMenuGuard } from "@/Views/Lib/ContextMenu/NativeContextMenuGuard";
import { InlineStyleNonce } from "@/Views/Lib/Csp/InlineStyleNonce";
import { BundledFontFaces } from "@/Views/Lib/Fonts/BundledFontFaces";
import { BrowserShortcutGuard } from "@/Views/Lib/Keyboard/BrowserShortcutGuard";
import { ExternalLinkGuard } from "@/Views/Lib/Navigation/ExternalLinkGuard";
import { ScrollbarStyle } from "@/Views/Lib/Scrollbars/ScrollbarStyle";
import { LauncherPage } from "@/Views/Pages/Launcher/LauncherPage";
import { FloatingDroppyPage } from "@/Views/Pages/Voice/FloatingDroppyPage";
import { GlowPage } from "@/Views/Pages/Voice/GlowPage";
import { ThemeController } from "@/Views/Providers/Theme/Models/ThemeController";
import { I18nInitializer } from "@/Views/Translations";

import "./index.css";

// Composition root. Preference loading is non-fatal: any failure falls back to detected or system defaults and the app
// still opens.
async function boot(): Promise<void>
{
  const bridge = NativeBridgeFactory.create();
  const view = (window as { __DROPPY_VIEW__?: unknown }).__DROPPY_VIEW__;

  // Droppy's floating window, the control glow and the launcher's bar load this page too: they render only themselves.
  if (view === "droppy" || view === "glow" || view === "launcher") {
    startOverlay(bridge, view);

    return;
  }

  // The native window starts hidden (tauri.conf.json) so its transparent frame never flashes the desktop while the shell
  // boots; it is revealed once mounted, or on a startup failure, so it is never lost.
  try {
    await startApplication(bridge);
  } finally {
    const reveal = (): void => {
      void bridge.showWindow().catch((error: unknown) => {
        console.warn("[droppy] failed to reveal the main window", error);
      });
    };

    // Started in the background (with the system): the window stays in the tray until the user opens it.
    const hidden = await bridge.launchedHidden().catch(() => false);

    // A hidden webview can throttle animation frames, so the double frame is
    // backed by a timer; `showWindow` is idempotent.
    if (!hidden) {
      requestAnimationFrame(() => requestAnimationFrame(reveal));
      window.setTimeout(reveal, 250);
    }
  }
}

function startOverlay(bridge: NativeBridge, view: "droppy" | "glow" | "launcher"): void
{
  I18nInitializer.setup("en");
  InlineStyleNonce.share(document);
  // index.html starts as the main window's frame (`windowed`: a border and rounded corners); an overlay has none.
  document.documentElement.classList.remove("windowed");
  document.documentElement.classList.add("droppy-overlay", "dark");

  const rootElement = document.getElementById("root");

  if (rootElement === null) {
    return;
  }

  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>{overlayPage(bridge, view)}</ErrorBoundary>
    </StrictMode>,
  );
}

function overlayPage(bridge: NativeBridge, view: "droppy" | "glow" | "launcher"): ReactNode
{
  switch (view) {
    case "droppy":
      return <FloatingDroppyPage overlay={bridge} />;

    case "glow":
      return <GlowPage overlay={bridge} />;

    case "launcher":
      return <LauncherPage launcher={bridge} overlay={bridge} />;
  }
}

/** Split out so `boot` always reveals the window. */
async function startApplication(bridge: NativeBridge): Promise<void>
{
  // One persistence boundary for the app's lifetime; its initialization is non-fatal.
  const persistence = DatabaseServiceFactory.create(bridge);
  const preferences = PreferencesServiceFactory.create(persistence.preferences);

  // Credentials are read from the native secure store at request time.
  const piRuntime = PiRuntimeFactory.create({
    repository: persistence.providers,
    credentialPort: bridge,
    modelVisibilityStorage: persistence.preferences,
    loopback: bridge,
    // In the Tauri shell provider HTTP goes through the native transport, so OpenAI-compatible endpoints without CORS
    // headers are reachable; the strict CSP blocks the models.dev catalog from the webview, so a plain browser skips it.
    ...(NativeRuntimeDetector.isTauriWebview() ? { providerHttp: bridge, modelCatalog: ModelCatalogAdapter.create() } : {}),
  });

  const mcpServices = McpRuntimeFactory.create(bridge);
  const web = new WebReader(bridge);

  // Locale, theme and scale load before the first render, so the first paint is already localized and themed.
  await persistence.init();
  const initial = await InitialPreferencesLoader.load(preferences);

  I18nInitializer.setup(initial.locale);
  ThemeController.apply(initial.themeMode);
  ThemeController.wear(initial.colorSet);

  await bridge.setWebviewZoom(initial.interfaceScale).catch((error: unknown) => {
    console.warn("[droppy] failed to apply interface scale", error);
  });

  // Registered before the first frame, so text does not reflow.
  BundledFontFaces.register();
  NativeContextMenuGuard.install();
  BrowserShortcutGuard.install();
  ExternalLinkGuard.install(bridge);
  InlineStyleNonce.share(document);
  ScrollbarStyle.apply(document);

  const frontendEnv = {
    VITE_APP_NAME: import.meta.env.VITE_APP_NAME,
    VITE_APP_ENV: import.meta.env.VITE_APP_ENV,
    VITE_APP_DEBUG: import.meta.env.VITE_APP_DEBUG,
  };

  const rootElement = document.getElementById("root");

  if (rootElement === null) {
    throw new Error("No #root element found in index.html");
  }

  createRoot(rootElement).render(
    <StrictMode>
      <ErrorBoundary>
        <AppBootstrap
          env={frontendEnv}
          bridge={bridge}
          persistence={persistence}
          preferences={preferences}
          piRuntime={piRuntime}
          mcpServices={mcpServices}
          web={web}
          initialThemeMode={initial.themeMode}
          initialColorSet={initial.colorSet}
          initialInterfaceScale={initial.interfaceScale}
        />
      </ErrorBoundary>
    </StrictMode>,
  );
}

void boot();
