import { Laptop } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

import { ChoiceGroup } from "@/Views/Components/App/ChoiceGroup";
import { AudioDeviceName } from "@/Views/Models/Voice/AudioDeviceName";
import { AudioDeviceSign } from "@/Views/Models/Voice/AudioDeviceSign";

/** The radio group's value for the system's default, which is stored empty. */
const SYSTEM_DEFAULT = "system-default";

/** Every device in sight; one unplugged since it was chosen reads as the default until it is back. */
export function AudioDeviceChoice({ kind, label, devices, value, onChange, onShown, compact = false }: {
  readonly kind: "input" | "output";
  readonly label: string;
  readonly devices: readonly { readonly id: string; readonly label: string }[];
  /** Empty for the system's default. */
  readonly value: string;
  readonly onChange: (id: string) => void;
  /**
   * Asks for the devices' names once shown (a microphone's need the window allowed to use one, so asking may open it a
   * moment): the Listening page asks, the chat's side panel does not.
   */
  readonly onShown?: () => void;
  readonly compact?: boolean;
})
{
  const { t } = useTranslation("voice");
  const known = value === "" || devices.some((device) => device.id === value);

  useEffect(() => onShown?.(), [onShown]);

  return (
    <ChoiceGroup
      label={label}
      layout="list"
      size={compact ? "compact" : "default"}
      value={known && value !== "" ? value : SYSTEM_DEFAULT}
      onChange={(next) => onChange(next === SYSTEM_DEFAULT ? "" : next)}
      options={[
        { value: SYSTEM_DEFAULT, icon: Laptop, label: t("devices.systemDefault") },
        ...devices.map((device) => ({ value: device.id, icon: AudioDeviceSign.of(device.label, kind), label: AudioDeviceName.short(device.label), title: device.label })),
      ]}
      testId={`devices-${kind}`}
    />
  );
}
