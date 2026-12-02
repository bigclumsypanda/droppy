export interface AudioDeviceList
{
  readonly inputs: readonly { readonly id: string; readonly label: string }[];
  readonly outputs: readonly { readonly id: string; readonly label: string }[];
  readonly refresh: () => void;
}
