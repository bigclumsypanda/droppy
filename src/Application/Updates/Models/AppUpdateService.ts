import type { AppUpdatePort } from "@/Application/Ports/Interfaces/AppUpdatePort";
import type { AppUpdateRelease } from "@/Application/Ports/Interfaces/AppUpdateRelease";
import type { AppUpdateCheck } from "@/Application/Ports/Types/AppUpdateCheck";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";

import type { AppUpdateServiceDependencies } from "../Interfaces/AppUpdateServiceDependencies";
import type { AppUpdateSnapshot } from "../Interfaces/AppUpdateSnapshot";
import type { AppUpdateStep } from "../Types/AppUpdateStep";
import { AppUpdateCheckSchedule } from "./AppUpdateCheckSchedule";
import { AppUpdateSnapshotStore } from "./AppUpdateSnapshotStore";

/**
 * Installs only when the user restarts for it. One step runs at a time; a request during a step is ignored, not queued:
 * its outcome would be the same.
 */
export class AppUpdateService
{
  private readonly port: AppUpdatePort;
  private readonly preferences: PreferencesService;
  private readonly now: () => number;
  private readonly configured: boolean;
  private readonly store = new AppUpdateSnapshotStore();
  private readonly schedule = new AppUpdateCheckSchedule(() => void this.backgroundCheck());
  private installGuard: (() => Promise<boolean>) | null = null;

  constructor({ port, preferences, configured, now = Date.now }: AppUpdateServiceDependencies)
  {
    this.port = port;
    this.preferences = preferences;
    this.configured = configured;
    this.now = now;

    if (!configured) {
      this.store.update({ state: { phase: "notConfigured" } });
    }
  }

  getSnapshot(): AppUpdateSnapshot
  {
    return this.store.get();
  }

  subscribe(listener: () => void): () => void
  {
    return this.store.subscribe(listener);
  }

  /**
   * Checks always run, so a new version is offered either way; the setting decides only whether it downloads on its own.
   * Returns the stop function.
   */
  start(): () => void
  {
    let stopped = false;

    void this.preferences.getAppUpdates().then(({ automatic }) => {
      if (stopped) {
        return;
      }

      this.store.update({ automatic });

      if (this.configured) {
        this.schedule.enable();
      }
    });

    return () => {
      stopped = true;
      this.schedule.disable();
    };
  }

  async setAutomatic(automatic: boolean): Promise<void>
  {
    this.store.update({ automatic });

    const { state } = this.store.get();

    if (automatic && state.phase === "available" && state.release.installMode !== "manual") {
      void this.download();
    }

    await this.preferences.setAppUpdates({ automatic });
  }

  async check(): Promise<void>
  {
    if (!this.configured || this.isBusy()) {
      return;
    }

    const previous = this.store.get().state;
    let result: AppUpdateCheck;

    this.store.update({ state: { phase: "checking" } });

    try {
      result = await this.port.checkForAppUpdate();
    } catch (error) {
      this.fail("check", null, error);

      return;
    }

    this.store.update({ lastCheckedAt: this.now() });

    if (result.status !== "available") {
      this.store.update({ state: { phase: result.status } });

      return;
    }

    const release: AppUpdateRelease = { version: result.version, notes: result.notes, publishedAt: result.publishedAt, installMode: result.installMode };
    // The native side keeps the verified package of a release it announces again.
    const alreadyDownloaded = previous.phase === "ready" && previous.release.version === release.version;

    if (alreadyDownloaded) {
      this.store.update({ state: { phase: "ready", release } });

      return;
    }

    this.store.update({ state: { phase: "available", release } });

    if (this.store.get().automatic && release.installMode !== "manual") {
      await this.download();
    }
  }

  async download(): Promise<void>
  {
    const release = this.pendingRelease();

    if (release === null || this.isBusy()) {
      return;
    }

    this.store.update({ state: { phase: "downloading", release, progress: null } });

    try {
      await this.port.downloadAppUpdate(({ downloaded, total }) => {
        const progress = total === null || total <= 0 ? null : Math.min(downloaded / total, 1);

        this.store.update({ state: { phase: "downloading", release, progress } });
      });
    } catch (error) {
      this.fail("download", release, error);

      return;
    }

    this.store.update({ state: { phase: "ready", release } });
  }

  /**
   * Lets the shell prepare for the restart (save or discard work, stop a running agent); `false` keeps the update waiting.
   * Returns the unregister function.
   */
  setInstallGuard(guard: () => Promise<boolean>): () => void
  {
    this.installGuard = guard;

    return () => {
      if (this.installGuard === guard) {
        this.installGuard = null;
      }
    };
  }

  /** On success the app restarts and this never settles. */
  async install(): Promise<void>
  {
    const release = this.installableRelease();

    if (release === null || !(await this.passInstallGuard())) {
      return;
    }

    this.store.update({ state: { phase: "installing", release } });

    try {
      await this.port.installAppUpdate();
    } catch (error) {
      this.fail("install", release, error);
    }
  }

  private installableRelease(): AppUpdateRelease | null
  {
    const { state } = this.store.get();

    if (state.phase === "ready" || (state.phase === "failed" && state.step === "install")) {
      return state.release;
    }

    return null;
  }

  private async passInstallGuard(): Promise<boolean>
  {
    if (this.installGuard === null) {
      return true;
    }

    try {
      return await this.installGuard();
    } catch (error) {
      console.warn("[droppy] preparing the update restart failed:", error instanceof Error ? error.message : String(error));

      return false;
    }
  }

  private pendingRelease(): AppUpdateRelease | null
  {
    const { state } = this.store.get();

    if (state.phase === "available" || (state.phase === "failed" && state.step === "download")) {
      return state.release;
    }

    return null;
  }

  private isBusy(): boolean
  {
    const { phase } = this.store.get().state;

    return phase === "checking" || phase === "downloading" || phase === "installing";
  }

  private async backgroundCheck(): Promise<void>
  {
    // A downloaded release only waits for the restart; checking again would announce it once more.
    if (this.store.get().state.phase === "ready") {
      return;
    }

    await this.check();
  }

  private fail(step: AppUpdateStep, release: AppUpdateRelease | null, error: unknown): void
  {
    console.warn(`[droppy] update ${step} failed:`, error instanceof Error ? error.message : String(error));
    this.store.update({ state: { phase: "failed", step, release } });
  }
}
