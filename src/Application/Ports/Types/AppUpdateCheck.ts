import type { AppUpdateRelease } from "../Interfaces/AppUpdateRelease";

/**
 * Mirrors `commands::update::UpdateCheckOutcome`. `unsupported`: the latest release has no package for this platform
 * or bundle type.
 */
export type AppUpdateCheck = { readonly status: "upToDate"; readonly currentVersion: string } | ({ readonly status: "available"; readonly currentVersion: string } & AppUpdateRelease) | {
  readonly status: "unsupported";
  readonly currentVersion: string;
};
