import { STABLE_VERSION_PATTERN } from "../Config/AppVersionPatterns";
import { APP_VERSION_STAGE } from "../Config/AppVersionStage";

/** Anything other than a plain release passes through untouched, so an unexpected version is never hidden. */
export class AppVersionLabel
{
  static format(version: string): string
  {
    const stable = STABLE_VERSION_PATTERN.exec(version);

    if (stable?.[1] !== undefined && APP_VERSION_STAGE.length > 0) {
      return `${stable[1]} ${APP_VERSION_STAGE}`;
    }

    return version;
  }
}
