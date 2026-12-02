import type { SystemAccess } from "../Types/SystemAccess";
import type { SystemAccessGrant } from "../Types/SystemAccessGrant";

export interface SystemAccessState
{
  readonly access: SystemAccess;
  readonly grant: SystemAccessGrant;
}
