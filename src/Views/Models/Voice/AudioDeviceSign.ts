import { Bluetooth, Headphones, type LucideIcon, Mic, Monitor, Speaker, Usb } from "lucide-react";

/** A picture of what a device is, read from its name in English (what Windows and macOS call them). */
export class AudioDeviceSign
{
  private static readonly KINDS: readonly { readonly pattern: RegExp; readonly icon: LucideIcon }[] = [
    { pattern: /headset|headphone|earbud|airpods|buds/iu, icon: Headphones },
    { pattern: /bluetooth|hands-free/iu, icon: Bluetooth },
    { pattern: /hdmi|displayport|monitor|display audio|tv\b/iu, icon: Monitor },
    { pattern: /usb/iu, icon: Usb },
  ];

  static of(label: string, kind: "input" | "output"): LucideIcon
  {
    return AudioDeviceSign.KINDS.find((known) => known.pattern.test(label))?.icon ?? (kind === "input" ? Mic : Speaker);
  }
}
