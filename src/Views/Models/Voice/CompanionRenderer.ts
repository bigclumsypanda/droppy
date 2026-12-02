import { DEFAULT_COMPANION_LOOK } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";

import { CompanionFigure } from "./CompanionFigure";
import { CompanionPrograms } from "./CompanionPrograms";
import { CompanionProjection } from "./CompanionProjection";
import { COMPANION_SINK } from "./Config/CompanionBodyConfig";
import { COMPANION_BUBBLE_SPOT, COMPANION_CROWN_SPOT, COMPANION_WORN_SPOT } from "./Config/CompanionCameraConfig";
import { COMPANION_ROSY_CHEEKS, COMPANION_TINTS } from "./Config/CompanionLookConfig";
import { BARE_COMPANION_PARTS } from "./Config/CompanionProgramConfig";
import type { CompanionFigureUniforms } from "./Interfaces/CompanionFigureUniforms";
import type { CompanionFrame } from "./Interfaces/CompanionFrame";
import type { CompanionPalette } from "./Interfaces/CompanionPalette";
import type { CompanionProgram } from "./Interfaces/CompanionProgramParts";
import type { CompanionShownLook } from "./Interfaces/CompanionShownLook";
import type { CompanionSpot } from "./Interfaces/CompanionSpot";

/**
 * One context for the canvas's whole life (a new size only resizes the drawing buffer); its programs are rebuilt when
 * the browser gives a lost context back. There is one program per hat, hairstyle and outfit worn together, so a frame
 * never pays for what is not worn.
 */
export class CompanionRenderer
{
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGLRenderingContext;
  private readonly programs: CompanionPrograms;
  private palette: CompanionPalette | null = null;
  private look: CompanionLook = DEFAULT_COMPANION_LOOK;
  private figure: CompanionFigureUniforms = CompanionFigure.uniforms(DEFAULT_COMPANION_LOOK);
  /** Drawn on while the program of a newer look is still being built. */
  private shown: CompanionShownLook | null = null;
  private lost = false;
  /** For what is placed by it on the page. */
  private drawn: { readonly frame: CompanionFrame; readonly figure: CompanionFigureUniforms; readonly stand: number } | null = null;

  private constructor(canvas: HTMLCanvasElement, gl: WebGLRenderingContext)
  {
    this.canvas = canvas;
    this.gl = gl;
    this.programs = new CompanionPrograms(gl);
    this.canvas.addEventListener("webglcontextlost", this.onLost);
    this.canvas.addEventListener("webglcontextrestored", this.onRestored);
  }

  /**
   * Null without WebGL or (unless `trusting`) when the shader does not build: the page shows its flat companion then. A
   * canvas no one sees (the wardrobe's pictures) trusts the shader and does not wait for it.
   */
  static create(canvas: HTMLCanvasElement, trusting = false): CompanionRenderer | null
  {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });

    if (gl === null) {
      return null;
    }

    const renderer = new CompanionRenderer(canvas, gl);

    // The smallest program, built in the breath: whether this context can draw the companion at all.
    if (!trusting && renderer.programs.use(BARE_COMPANION_PARTS, true) === null) {
      renderer.dispose();

      return null;
    }

    return renderer;
  }

  resize(size: number, ratio: number): void
  {
    this.canvas.width = Math.round(size * ratio);
    this.canvas.height = Math.round(size * ratio);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Worn while the look's tint is `theme`. */
  colors(palette: CompanionPalette): void
  {
    this.palette = palette;
  }

  /** Until its program is built, the look before it is drawn. */
  setLook(look: CompanionLook): void
  {
    if (look !== this.look) {
      this.look = look;
      this.figure = CompanionFigure.uniforms(look);
      this.programs.prepare(this.figure.parts);
    }
  }

  ready(): boolean
  {
    return this.programs.settled(this.figure.parts);
  }

  draw(frame: CompanionFrame): void
  {
    const drawing = this.lost ? null : this.choose();

    if (drawing === null) {
      return;
    }

    const { gl, programs } = this;
    const { look, figure, program } = drawing;
    // An animal's glow is the theme's; a drop wears its tint.
    const palette = look.tint === "theme" || figure.animal !== null ? this.palette : COMPANION_TINTS[look.tint];

    if (palette === null) {
      return;
    }

    const at = (name: string): WebGLUniformLocation | null => programs.uniform(program, name);

    gl.uniform2f(at("u_resolution"), this.canvas.width, this.canvas.height);
    gl.uniform1f(at("u_time"), frame.time);
    const stand = CompanionRenderer.stand(figure, frame);

    this.drawn = { frame, figure, stand };
    gl.uniform4f(at("u_pose"), frame.yaw, frame.pitch, frame.roll, stand);
    gl.uniform4f(at("u_face"), frame.eyes, frame.mouth, frame.stretch * figure.stretch, frame.ripple + figure.wobble);
    gl.uniform4f(at("u_mood"), frame.level, frame.hue, frame.swirl, frame.bare);
    gl.uniform4f(at("u_feel"), frame.smile, frame.joy, frame.slant, look.cheeks ? Math.max(frame.blush, COMPANION_ROSY_CHEEKS) : frame.blush);
    gl.uniform4f(at("u_quirk"), frame.round, frame.wink, frame.lid, frame.glare);
    gl.uniform4f(at("u_dark"), frame.flush, frame.queasy, frame.pale, frame.grimace);
    gl.uniform4f(at("u_brow"), frame.brow, frame.raise, frame.tears, frame.hearts);
    gl.uniform4f(at("u_look"), ...figure.look);
    gl.uniform4f(at("u_shape"), ...figure.shape);
    gl.uniform4f(at("u_wear"), figure.wear[0], figure.wear[1], frame.gape, figure.wear[3]);
    gl.uniform4f(at("u_fit"), ...figure.fit);

    for (const [name, place] of Object.entries(figure.places)) {
      gl.uniform3f(at(name), ...place);
    }

    if (figure.animal !== null) {
      const { blob, breed, coat } = figure.animal;

      gl.uniform3f(at("u_blob"), ...blob);
      gl.uniform4f(at("u_breed"), ...breed);
      gl.uniform3f(at("u_fur"), ...coat.fur);
      gl.uniform3f(at("u_mark"), ...coat.mark);
      gl.uniform3f(at("u_pale"), ...coat.pale);
      gl.uniform3f(at("u_patch"), ...coat.patch);
      gl.uniform3f(at("u_skin"), ...coat.skin);
      gl.uniform3f(at("u_iris"), ...coat.iris);
      gl.uniform4f(at("u_pattern"), ...coat.pattern);
    }

    gl.uniform3f(at("u_core"), ...palette.core);
    gl.uniform3f(at("u_flow"), ...palette.flow);
    gl.uniform3f(at("u_glow"), ...palette.glow);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /**
   * While the look's program is being built, the look drawn before (none at first: nothing rather than another body); a
   * look whose program will not build, without what it wears.
   */
  private choose(): (CompanionShownLook & { readonly program: CompanionProgram }) | null
  {
    const own = this.programs.use(this.figure.parts);

    if (own !== null) {
      this.shown = { look: this.look, figure: this.figure };

      return { ...this.shown, program: own };
    }

    if (this.programs.settled(this.figure.parts)) {
      const bare = this.programs.use(BARE_COMPANION_PARTS, true);

      return bare === null ? null : { look: this.look, figure: this.figure, program: bare };
    }

    const before = this.shown === null ? null : this.programs.use(this.shown.figure.parts);

    return before === null || this.shown === null ? null : { ...this.shown, program: before };
  }

  dispose(): void
  {
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onRestored);
    this.programs.dispose();
  }

  private readonly onLost = (event: Event): void => {
    // Without this the browser never gives the context back.
    event.preventDefault();
    this.lost = true;
    this.programs.forget();
  };

  private readonly onRestored = (): void => {
    this.lost = false;
    this.programs.reset();
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  };

  /** Null before a frame was drawn. */
  bubbleSpot(side: "left" | "right" = "right"): CompanionSpot | null
  {
    if (this.drawn === null) {
      return null;
    }

    const { across, over, forward } = COMPANION_BUBBLE_SPOT;

    return CompanionProjection.spot([side === "right" ? across : -across, this.drawn.figure.fit[0] + over, forward], this.drawn.figure, this.drawn.frame, this.drawn.stand);
  }

  wornSpot(): CompanionSpot | null
  {
    if (this.drawn === null) {
      return null;
    }

    const { down, forward } = COMPANION_WORN_SPOT;

    return CompanionProjection.spot([0, this.drawn.figure.bottom * down, forward], this.drawn.figure, this.drawn.frame, this.drawn.stand);
  }

  crownSpot(): CompanionSpot | null
  {
    if (this.drawn === null) {
      return null;
    }

    return CompanionProjection.spot([0, this.drawn.figure.fit[0] + COMPANION_CROWN_SPOT.over, 0], this.drawn.figure, this.drawn.frame, this.drawn.stand);
  }

  /**
   * The floor holds the body: it squashes and stretches from the floor up, stands on its lowest point when it rolls and
   * never sinks through. The floor is `figure.floor` above the canvas's lower edge.
   */
  private static stand(figure: CompanionFigureUniforms, frame: CompanionFrame): number
  {
    const steps = figure.sinks;
    const at = Math.min(Math.abs(frame.roll) / COMPANION_SINK.step, steps.length - 1);
    const below = Math.floor(at);
    const sink = (steps[below] ?? 0) + ((steps[Math.min(below + 1, steps.length - 1)] ?? 0) - (steps[below] ?? 0)) * (at - below);
    const lowest = (figure.bottom - sink) * frame.stretch * figure.stretch;

    return -1 + figure.floor - lowest + Math.max(0, frame.lift);
  }
}
