import { CompanionShaderSource } from "./CompanionShaderSource";
import { COMPANION_PROGRAM_LIMIT } from "./Config/CompanionProgramConfig";
import { COMPANION_VERTEX_SHADER } from "./Config/CompanionShaders";
import type { CompanionProgramBuilding as Building } from "./Interfaces/CompanionProgramBuilding";
import type { CompanionProgram, CompanionProgramParts } from "./Interfaces/CompanionProgramParts";

/**
 * Building a program takes the GPU's compiler most of a second. With `KHR_parallel_shader_compile` asking only
 * starts it: `use` answers null until it is done and the caller draws what it drew before, so the page never stalls.
 * A combination that would not build is never tried again.
 */
export class CompanionPrograms
{
  private readonly gl: WebGLRenderingContext;
  /** Latest used last. */
  private readonly kept = new Map<string, Building>();
  private readonly broken = new Set<string>();
  private vertex: WebGLShader | null = null;
  private parallel: { readonly COMPLETION_STATUS_KHR: number } | null;

  constructor(gl: WebGLRenderingContext)
  {
    this.gl = gl;
    this.parallel = CompanionPrograms.background(gl);
    this.reset();
  }

  /**
   * Null where it does not build, or (unless `wait`) while it is still being built: the caller keeps drawing with the
   * program it had.
   */
  use(parts: CompanionProgramParts, wait = false): CompanionProgram | null
  {
    const key = CompanionShaderSource.key(parts);
    const known = this.kept.get(key) ?? this.start(key, parts);

    if (known === null || !this.settle(key, known, wait)) {
      return null;
    }

    this.kept.delete(key);
    this.kept.set(key, known);
    this.gl.useProgram(known.made.program);

    return known.made;
  }

  prepare(parts: CompanionProgramParts): void
  {
    const key = CompanionShaderSource.key(parts);

    if (!this.kept.has(key)) {
      this.start(key, parts);
    }
  }

  settled(parts: CompanionProgramParts): boolean
  {
    const key = CompanionShaderSource.key(parts);
    const known = this.kept.get(key);

    return this.broken.has(key) || (known !== undefined && this.settle(key, known, false));
  }

  uniform(of: CompanionProgram, name: string): WebGLUniformLocation | null
  {
    const known = of.uniforms.get(name);

    if (known !== undefined) {
      return known;
    }

    const location = this.gl.getUniformLocation(of.program, name);

    of.uniforms.set(name, location);

    return location;
  }

  forget(): void
  {
    this.kept.clear();
    this.broken.clear();
    this.vertex = null;
  }

  reset(): void
  {
    const { gl } = this;

    this.forget();
    this.parallel = CompanionPrograms.background(gl);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  dispose(): void
  {
    for (const { made } of this.kept.values()) {
      this.gl.deleteProgram(made.program);
    }

    this.forget();
  }

  private static background(gl: WebGLRenderingContext): { readonly COMPLETION_STATUS_KHR: number } | null
  {
    return (gl.getExtension("KHR_parallel_shader_compile")) ?? null;
  }

  /** One that did not build is forgotten and never tried again. */
  private settle(key: string, known: Building, wait: boolean): boolean
  {
    if (known.ready) {
      return true;
    }

    const { gl, parallel } = this;

    if (!wait && parallel !== null && gl.getProgramParameter(known.made.program, parallel.COMPLETION_STATUS_KHR) !== true) {
      return false;
    }

    const linked = gl.getProgramParameter(known.made.program, gl.LINK_STATUS) === true;

    if (!linked) {
      console.warn("The companion's shader did not build", known.fragment === null ? "" : gl.getShaderInfoLog(known.fragment), gl.getProgramInfoLog(known.made.program));
    }

    if (known.fragment !== null) {
      // A linked program keeps what it needs of its fragment shader.
      gl.deleteShader(known.fragment);
      known.fragment = null;
    }

    if (!linked) {
      gl.deleteProgram(known.made.program);
      this.kept.delete(key);
      this.broken.add(key);

      return false;
    }

    known.ready = true;

    return true;
  }

  private start(key: string, parts: CompanionProgramParts): Building | null
  {
    if (this.broken.has(key)) {
      return null;
    }

    const { gl } = this;

    this.vertex ??= this.compile(gl.VERTEX_SHADER, COMPANION_VERTEX_SHADER);

    const fragment = this.compile(gl.FRAGMENT_SHADER, CompanionShaderSource.fragment(parts));

    if (this.vertex === null || fragment === null) {
      this.broken.add(key);

      return null;
    }

    const program = gl.createProgram();

    gl.attachShader(program, this.vertex);
    gl.attachShader(program, fragment);
    // The triangle's corners are attribute 0 in every program, so one buffer serves them all.
    gl.bindAttribLocation(program, 0, "a_position");
    gl.linkProgram(program);

    const building: Building = { made: { program, uniforms: new Map() }, ready: false, fragment };

    this.kept.set(key, building);
    this.trim();

    return building;
  }

  /** Never one still being built. */
  private trim(): void
  {
    for (const [key, { made, ready }] of this.kept) {
      if (this.kept.size <= COMPANION_PROGRAM_LIMIT) {
        return;
      }

      if (ready) {
        this.gl.deleteProgram(made.program);
        this.kept.delete(key);
      }
    }
  }

  /**
   * Its status is not asked for: that would wait for the compiler. A broken shader shows as a program that does not link
   * (`settle`), with the compiler's own words.
   */
  private compile(type: number, source: string): WebGLShader | null
  {
    const shader = this.gl.createShader(type);

    if (shader === null) {
      return null;
    }

    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);

    return shader;
  }
}
