import { VOICE_DUCK } from "./Config/VoiceDuckConfig";

export class VoiceDuck
{
  private node: GainNode | null = null;
  private down = false;
  private letGo: ReturnType<typeof setTimeout> | null = null;

  insert(context: AudioContext, from: AudioNode, to: AudioNode): void
  {
    this.node = context.createGain();
    this.node.gain.value = this.down ? VOICE_DUCK.level : 1;
    from.connect(this.node);
    this.node.connect(to);
  }

  set(on: boolean): void
  {
    this.down = on;

    if (this.letGo !== null) {
      clearTimeout(this.letGo);
      this.letGo = null;
    }

    if (on) {
      this.letGo = setTimeout(() => this.set(false), VOICE_DUCK.holdMs);
    }

    const node = this.node;

    if (node !== null) {
      node.gain.cancelScheduledValues(node.context.currentTime);
      node.gain.setTargetAtTime(on ? VOICE_DUCK.level : 1, node.context.currentTime, on ? VOICE_DUCK.attackSeconds : VOICE_DUCK.releaseSeconds);
    }
  }
}
