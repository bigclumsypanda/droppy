import type { SystemAccess } from "../Types/SystemAccess";
import type { SystemAccessState } from "./SystemAccessState";

/** A system that asks for none of them (Windows) lists nothing. */
export interface SystemAccessPort
{
  listSystemAccess(): Promise<readonly SystemAccessState[]>;
  /** Shows the system's own question where it still can, else opens the page in the system's settings. */
  askSystemAccess(access: SystemAccess): Promise<void>;
  /** macOS hands a running program the screen only once it started again. */
  restartForSystemAccess(): Promise<void>;
}
