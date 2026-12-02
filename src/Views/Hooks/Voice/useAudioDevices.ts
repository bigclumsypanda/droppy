import { useCallback, useEffect, useState } from "react";

import type { AudioDeviceList } from "./Interfaces/AudioDeviceList";

const NONE = { inputs: [], outputs: [] };

/** Names are known once the window may use the microphone; before that a device reads by its number. */
export function useAudioDevices(): AudioDeviceList
{
  const [devices, setDevices] = useState<Omit<AudioDeviceList, "refresh">>(NONE);
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const media = typeof navigator === "undefined" ? undefined : navigator.mediaDevices;

    if (media?.enumerateDevices === undefined) {
      return;
    }

    let cancelled = false;

    const read = (): void => {
      void media.enumerateDevices().then(async (found) => {
        let all = found;

        // The webview lists no microphone before the page has asked for one: ask once, closing it at once.
        if (generation > 0 && !all.some((device) => device.kind === "audioinput")) {
          const stream = await media.getUserMedia({ audio: true }).catch(() => null);
          stream?.getTracks().forEach((track) => track.stop());
          all = await media.enumerateDevices();
        }

        if (cancelled) {
          return;
        }

        // The "default" and "communications" entries repeat a real device: the empty id stands for the default.
        const listed = (kind: MediaDeviceKind) => all.filter((device) => device.kind === kind && device.deviceId !== "default" && device.deviceId !== "communications" && device.deviceId !== "");

        setDevices({
          inputs: listed("audioinput").map((device, index) => ({ id: device.deviceId, label: device.label || `Microphone ${index + 1}` })),
          outputs: listed("audiooutput").map((device, index) => ({ id: device.deviceId, label: device.label || `Speakers ${index + 1}` })),
        });
      }).catch(() => undefined);
    };

    read();
    media.addEventListener("devicechange", read);

    return () => {
      cancelled = true;
      media.removeEventListener("devicechange", read);
    };
  }, [generation]);

  // Read again when a chooser opens: a device plugged in, or the microphone allowed, since.
  const refresh = useCallback(() => setGeneration((value) => value + 1), []);

  return { ...devices, refresh };
}
