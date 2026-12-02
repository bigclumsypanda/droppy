export interface AcpChoice
{
  readonly configId: string;
  readonly current: string;
  readonly options: readonly { readonly value: string; readonly name: string; readonly description?: string }[];
}
