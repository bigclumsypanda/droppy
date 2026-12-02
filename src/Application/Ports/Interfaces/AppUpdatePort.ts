import type { AppUpdateCheck } from "../Types/AppUpdateCheck";
import type { AppUpdateDownloadProgress } from "./AppUpdateDownloadProgress";

/**
 * The native side owns the endpoint, the signature key and the package; the renderer can only ask it to check,
 * download what it announced and install what it verified.
 */
export interface AppUpdatePort
{
  /** Rejects when the manifest cannot be read. */
  checkForAppUpdate(): Promise<AppUpdateCheck>;
  /** Signature-verified; the release announced by the last check. */
  downloadAppUpdate(onProgress: (progress: AppUpdateDownloadProgress) => void): Promise<void>;
  /**
   * Restarts into the new version, so a successful call never resolves. Rejects when installation fails (a cancelled
   * administrator prompt); the package stays ready.
   */
  installAppUpdate(): Promise<void>;
}
