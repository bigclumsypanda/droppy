import type { ReferenceImageIssueCode } from "../Types/ReferenceImageIssueCode";

export interface ReferenceImageRejection
{
  /** Basename only; never a path. */
  readonly name: string;
  readonly code: ReferenceImageIssueCode;
}
