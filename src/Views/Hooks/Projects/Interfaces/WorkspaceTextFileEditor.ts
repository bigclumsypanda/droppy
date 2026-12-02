export interface WorkspaceTextFileEditor
{
  readonly text: string;
  readonly setText: (text: string) => void;
  /** Read, or found missing. */
  readonly loaded: boolean;
  readonly exists: boolean;
  readonly dirty: boolean;
  readonly saving: boolean;
  /** Null when nothing failed. */
  readonly error: string | null;
  /** False when writing failed. */
  readonly save: (next?: string) => Promise<boolean>;
  readonly revert: () => void;
}
