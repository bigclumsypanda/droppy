export interface WorkspacePathInfo
{
  readonly exists: boolean;
  readonly kind: "file" | "dir" | null;
  readonly size: number;
}
