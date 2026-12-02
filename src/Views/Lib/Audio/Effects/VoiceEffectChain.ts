import type { VoiceEffect } from "@/Application/Preferences/Types/VoiceEffect";

import { VOICE_EFFECT_SOUNDS as SOUNDS } from "./Config/VoiceEffectSounds";
import type { EffectChain } from "./Interfaces/EffectChain";
import type { EffectPath } from "./Interfaces/EffectPath";
import { VoiceEffectNodes } from "./VoiceEffectNodes";

/**
 * Builds one effect as native nodes (no worklet: nothing to load past the release CSP), on a live context or an offline
 * one alike. `none` is a single unity gain, so the plain voice passes bit for bit; every other effect is brought back
 * to the plain voice's loudness and limited.
 */
export class VoiceEffectChain
{
  static build(context: BaseAudioContext, effect: VoiceEffect, strength: number): EffectChain
  {
    const nodes = new VoiceEffectNodes(context);
    const input = nodes.gain(1);
    const output = nodes.gain(1);
    const dispose = (): void => nodes.dispose();

    if (effect === "none") {
      input.connect(output);

      return { input, output, tailSeconds: 0, dispose };
    }

    const shaped = Math.max(0, Math.min(1, strength));
    const mix = nodes.gain(VoiceEffectChain.level(SOUNDS[effect].level, shaped));
    const path = new VoiceEffectChain(nodes, input, mix, shaped).route(effect);

    mix.connect(nodes.limiter(SOUNDS.limiter)).connect(nodes.gain(SOUNDS.afterLimiter)).connect(output);

    return { input, output, tailSeconds: path.tailSeconds, dispose };
  }

  /** Between the measured points. */
  private static level(levels: readonly number[], strength: number): number
  {
    const at = SOUNDS.levelAt;

    for (let index = 1; index < at.length; index += 1) {
      const from = at[index - 1] ?? 0;
      const to = at[index] ?? 1;

      if (strength <= to) {
        const share = (strength - from) / (to - from);

        return (levels[index - 1] ?? 1) + ((levels[index] ?? 1) - (levels[index - 1] ?? 1)) * share;
      }
    }

    return levels[levels.length - 1] ?? 1;
  }

  private readonly nodes: VoiceEffectNodes;
  private readonly input: GainNode;
  private readonly output: GainNode;
  private readonly strength: number;

  private constructor(nodes: VoiceEffectNodes, input: GainNode, output: GainNode, strength: number)
  {
    this.nodes = nodes;
    this.input = input;
    this.output = output;
    this.strength = strength;
  }

  private route(effect: VoiceEffect): EffectPath
  {
    switch (effect) {
      case "none":
      case "chipmunk":
        this.input.connect(this.output);

        return { tailSeconds: 0 };

      case "robot":
        return this.robot();

      case "alien":
        return this.alien();

      case "radio":
        return this.radio();

      case "echo":
        return this.echo();

      case "hall":
        return this.hall();

      case "chorus":
        return this.chorus();

      case "underwater":
        return this.underwater();

      case "deep":
        return this.deep();
    }
  }

  private robot(): EffectPath
  {
    const sound = SOUNDS.robot;
    const feedback = this.at(sound.feedback);
    const wet = this.at(sound.wet);
    // y[n] = x[n] + feedback · y[n − period]: the tube rings at the period's pitch and its harmonics.
    const tube = this.nodes.gain(1);
    const period = this.nodes.delay(sound.combSeconds);
    const ring = this.nodes.ring(sound.ringHz);

    this.input.connect(tube);
    tube.connect(period).connect(this.nodes.gain(feedback)).connect(tube);
    tube.connect(this.nodes.gain((1 - feedback) * wet)).connect(this.output);
    tube.connect(ring).connect(this.nodes.gain((1 - feedback) * wet * this.at(sound.ring))).connect(this.output);
    this.input.connect(this.nodes.gain(1 - wet)).connect(this.output);

    return { tailSeconds: 0.1 };
  }

  private alien(): EffectPath
  {
    const sound = SOUNDS.alien;
    const ring = this.at(sound.ring);
    const wobble = this.wobble(sound.wobbleHz, this.at(sound.wobbleSeconds));

    wobble.connect(this.nodes.gain(1 - ring * 0.6)).connect(this.output);
    wobble.connect(this.nodes.ring(sound.ringHz)).connect(this.nodes.gain(ring)).connect(this.output);

    return { tailSeconds: 0 };
  }

  private radio(): EffectPath
  {
    const sound = SOUNDS.radio;
    const wet = this.at(sound.wet);

    this.input
      .connect(this.nodes.filter("highpass", this.at(sound.lowHz)))
      .connect(this.nodes.filter("lowpass", this.at(sound.highHz)))
      .connect(this.nodes.filter("peaking", sound.presenceHz, { gainDb: this.at(sound.presenceDb) }))
      .connect(this.nodes.shaper(this.at(sound.drive)))
      .connect(this.nodes.gain(wet))
      .connect(this.output);

    this.input.connect(this.nodes.gain(1 - wet)).connect(this.output);

    return { tailSeconds: 0 };
  }

  private echo(): EffectPath
  {
    const sound = SOUNDS.echo;
    const feedback = this.at(sound.feedback);
    const delay = this.nodes.delay(sound.delaySeconds);
    const dark = this.nodes.filter("lowpass", sound.darkHz);

    this.input.connect(this.output);
    this.input.connect(this.nodes.gain(this.at(sound.wet))).connect(delay).connect(dark).connect(this.output);
    dark.connect(this.nodes.gain(feedback)).connect(delay);

    // Until the repeats are 30 dB down, below a voice in the room.
    return { tailSeconds: sound.delaySeconds * (1 + Math.log(SOUNDS.audibleTail) / Math.log(feedback)) };
  }

  private hall(): EffectPath
  {
    const sound = SOUNDS.hall;
    const decay = this.at(sound.decaySeconds);

    this.input.connect(this.nodes.gain(this.at(sound.dry))).connect(this.output);
    this.input.connect(this.nodes.hall(decay, sound.preDelaySeconds)).connect(this.nodes.gain(this.at(sound.wet))).connect(this.output);

    // The impulse falls 60 dB over `decay`: 30 dB, below a voice in the room, at half of it.
    return { tailSeconds: decay / 2 + sound.preDelaySeconds };
  }

  private chorus(): EffectPath
  {
    const sound = SOUNDS.chorus;
    const wet = this.at(sound.wet);
    const depth = this.at(sound.depthSeconds);

    this.input.connect(this.output);

    for (const [index, seconds] of sound.delaySeconds.entries()) {
      const voice = this.nodes.delay(seconds);

      this.nodes.sway(voice.delayTime, sound.rateHz[index] ?? 1, depth);
      this.input.connect(voice).connect(this.nodes.gain(wet)).connect(this.nodes.pan(index === 0 ? -sound.spread : sound.spread)).connect(this.output);
    }

    return { tailSeconds: Math.max(...sound.delaySeconds) + depth };
  }

  private underwater(): EffectPath
  {
    const sound = SOUNDS.underwater;
    const wet = this.at(sound.wet);

    this.wobble(sound.wobbleHz, this.at(sound.wobbleSeconds))
      .connect(this.nodes.filter("lowpass", this.at(sound.cutoffHz), { q: this.at(sound.resonance) }))
      .connect(this.nodes.gain(wet))
      .connect(this.output);

    this.input.connect(this.nodes.gain(1 - wet)).connect(this.output);

    return { tailSeconds: 0 };
  }

  private deep(): EffectPath
  {
    const sound = SOUNDS.deep;

    this.input.connect(this.nodes.filter("lowshelf", sound.shelfHz, { gainDb: this.at(sound.shelfDb) })).connect(this.output);

    return { tailSeconds: 0 };
  }

  /** The input on a delay line that drifts: its pitch wavers by a hair. */
  private wobble(hz: number, depthSeconds: number): DelayNode
  {
    const line = this.nodes.delay(depthSeconds * 2);

    this.nodes.sway(line.delayTime, hz, depthSeconds);
    this.input.connect(line);

    return line;
  }

  private at(range: readonly [number, number]): number
  {
    return range[0] + (range[1] - range[0]) * this.strength;
  }
}
