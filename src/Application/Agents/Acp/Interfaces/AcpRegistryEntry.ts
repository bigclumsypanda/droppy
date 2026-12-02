export interface AcpRegistryEntry
{
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly description?: string;
  readonly icon?: string;
  readonly distribution: {
    readonly npx?: { readonly package: string; readonly args?: readonly string[]; readonly env?: Readonly<Record<string, string>> };
    readonly uvx?: { readonly package: string; readonly args?: readonly string[] };
    readonly binary?: Readonly<Record<string, { readonly archive: string; readonly cmd: string; readonly args?: readonly string[] }>>;
  };
}
