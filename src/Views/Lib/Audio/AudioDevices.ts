import type { RoutableAudioContext } from "./Types/RoutableAudioContext";

/**
 * An empty id is the system's default. A change of speakers moves the voice at once; a change of microphone applies
 * the next time it opens.
 */
export class AudioDevices
{
  private static inputId = "";
  private static outputId = "";
  private static readonly outputs = new Set<RoutableAudioContext>();

  static get input(): string
  {
    return AudioDevices.inputId;
  }

  static choose(input: string, output: string): void
  {
    AudioDevices.inputId = input;

    if (output === AudioDevices.outputId) {
      return;
    }

    AudioDevices.outputId = output;
    AudioDevices.outputs.forEach((context) => AudioDevices.route(context));
  }

  static attach(context: AudioContext): void
  {
    AudioDevices.outputs.add(context);
    AudioDevices.route(context);
  }

  static detach(context: AudioContext): void
  {
    AudioDevices.outputs.delete(context);
  }

  private static route(context: RoutableAudioContext): void
  {
    if (context.setSinkId === undefined || context.state === "closed") {
      return;
    }

    // A device unplugged since it was chosen leaves the voice on the default one.
    context.setSinkId(AudioDevices.outputId).catch(() => context.setSinkId?.("").catch(() => undefined));
  }
}
