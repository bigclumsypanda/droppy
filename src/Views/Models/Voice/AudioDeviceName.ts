/**
 * Windows names an endpoint "Microphone (2- fifine Microphone)" and the webview adds USB ids "(3142:a008)": the ids,
 * the "2- " and a kind the device's own name already says all go.
 */
export class AudioDeviceName
{
  private static readonly USB_IDS = /\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/iu;

  private static readonly KIND_AND_DEVICE = /^(?<kind>[^()]+?)\s*\((?:\d+-\s*)?(?<device>.+)\)$/u;

  static short(label: string): string
  {
    const trimmed = label.replace(AudioDeviceName.USB_IDS, "").trim();
    const parts = AudioDeviceName.KIND_AND_DEVICE.exec(trimmed)?.groups;

    if (parts?.["kind"] === undefined || parts["device"] === undefined) {
      return trimmed === "" ? label : trimmed;
    }

    const kind = parts["kind"].trim();
    const device = parts["device"].trim();

    return device.toLowerCase().includes(kind.toLowerCase()) ? device : `${kind} (${device})`;
  }
}
