import { describe, expect, it, vi } from "vitest";

import { CompanionPrograms } from "@/Views/Models/Voice/CompanionPrograms";
import { COMPANION_PROGRAM_LIMIT } from "@/Views/Models/Voice/Config/CompanionProgramConfig";

/**
 * A WebGL context as far as the programs use one: it counts what is compiled, linked and deleted, refuses to link the
 * sources `refuses` names, and (with `parallel`) builds in the background until `finish` is called.
 */
function context(refuses: (source: string) => boolean = () => false, parallel = false): {
  readonly gl: WebGLRenderingContext;
  readonly linked: () => number;
  readonly deleted: () => number;
  readonly fragments: string[];
  readonly finish: () => void;
}
{
  const COMPLETION = 99;
  const sources = new Map<object, string>();
  const attached = new Map<object, object[]>();
  const finished = new Set<object>();
  const fragments: string[] = [];
  let linked = 0;
  let deleted = 0;

  const gl = {
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    STATIC_DRAW: 6,
    FLOAT: 7,
    getExtension: (name: string) => (parallel && name === "KHR_parallel_shader_compile" ? { COMPLETION_STATUS_KHR: COMPLETION } : null),
    createBuffer: () => ({}),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    createShader: (type: number) => ({ type }),
    shaderSource: (shader: { type: number }, source: string) => {
      sources.set(shader, source);

      if (shader.type === 2) {
        fragments.push(source);
      }
    },
    compileShader: vi.fn(),
    getShaderParameter: (shader: object) => !refuses(sources.get(shader) ?? ""),
    getShaderInfoLog: () => "refused",
    deleteShader: vi.fn(),
    createProgram: () => ({}),
    attachShader: (program: object, shader: object) => attached.set(program, [...(attached.get(program) ?? []), shader]),
    bindAttribLocation: vi.fn(),
    linkProgram: () => {
      linked += 1;
    },
    getProgramParameter: (program: object, what: number) =>
      what === COMPLETION ? !parallel || finished.has(program) : !(attached.get(program) ?? []).some((shader) => refuses(sources.get(shader) ?? "")),
    getProgramInfoLog: () => "",
    deleteProgram: () => {
      deleted += 1;
    },
    useProgram: vi.fn(),
    getUniformLocation: (_program: object, name: string) => ({ name }),
  };

  return {
    gl: gl as unknown as WebGLRenderingContext,
    linked: () => linked,
    deleted: () => deleted,
    fragments,
    finish: () => {
      for (const program of attached.keys()) {
        finished.add(program);
      }
    },
  };
}

describe("CompanionPrograms", () => {
  it("builds a program once for what is worn and uses it again whatever else the look is", () => {
    const { gl, linked, fragments } = context();
    const programs = new CompanionPrograms(gl);
    const first = programs.use({ body: 0, hat: 3, hair: 0, outfit: 1 });

    for (let frame = 0; frame < 100; frame += 1) {
      expect(programs.use({ body: 0, hat: 3, hair: 0, outfit: 1 })).toBe(first);
    }

    expect(linked()).toBe(1);
    expect(fragments).toHaveLength(1);
    expect(fragments[0]).toContain("#define HAT 3\n#define HAIR 0\n#define OUTFIT 1\n");

    programs.use({ body: 0, hat: 0, hair: 0, outfit: 0 });

    expect(linked()).toBe(2);
  });

  it("builds in the background where it can: nothing waits, several are built at once, each is used once built", () => {
    const { gl, linked, finish } = context(() => false, true);
    const programs = new CompanionPrograms(gl);
    const cap = { body: 4, hat: 3, hair: 0, outfit: 0 };
    const crown = { body: 4, hat: 5, hair: 0, outfit: 0 };

    programs.prepare(cap);
    programs.prepare(crown);

    // Both started at once, and neither is waited for.
    expect(linked()).toBe(2);
    expect(programs.use(cap)).toBeNull();
    expect(programs.settled(crown)).toBe(false);

    finish();

    expect(programs.settled(crown)).toBe(true);
    expect(programs.use(cap)).not.toBeNull();
    expect(linked()).toBe(2);
    // Where it must be drawn at once, it is waited for.
    expect(programs.use({ body: 0, hat: 0, hair: 0, outfit: 0 }, true)).not.toBeNull();
  });

  it("looks a uniform up once per program", () => {
    const { gl } = context();
    const lookup = vi.spyOn(gl, "getUniformLocation");
    const programs = new CompanionPrograms(gl);
    const program = programs.use({ body: 0, hat: 0, hair: 0, outfit: 0 });

    if (program === null) {
      throw new Error("the program did not build");
    }

    expect(programs.uniform(program, "u_time")).toBe(programs.uniform(program, "u_time"));
    expect(lookup).toHaveBeenCalledTimes(1);
  });

  it("never builds again what did not build", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const { gl, linked, fragments } = context((source) => source.includes("#define HAT 5"));
    const programs = new CompanionPrograms(gl);

    for (let frame = 0; frame < 50; frame += 1) {
      expect(programs.use({ body: 0, hat: 5, hair: 0, outfit: 0 })).toBeNull();
    }

    // Tried once, and never again.
    expect(fragments).toHaveLength(1);
    expect(linked()).toBe(1);
    expect(warn).toHaveBeenCalledTimes(1);
    // What does build still does.
    expect(programs.use({ body: 0, hat: 0, hair: 0, outfit: 0 })).not.toBeNull();

    warn.mockRestore();
  });

  it("keeps only so many programs, deleting the one used longest ago", () => {
    const { gl, linked, deleted } = context();
    const programs = new CompanionPrograms(gl);

    for (let hair = 0; hair < COMPANION_PROGRAM_LIMIT; hair += 1) {
      programs.use({ body: 0, hat: 0, hair, outfit: 0 });
    }

    expect(deleted()).toBe(0);

    // The first is used again, so the second is the one that goes when another comes.
    programs.use({ body: 0, hat: 0, hair: 0, outfit: 0 });
    programs.use({ body: 0, hat: 1, hair: 0, outfit: 0 });

    expect(deleted()).toBe(1);
    expect(linked()).toBe(COMPANION_PROGRAM_LIMIT + 1);

    programs.use({ body: 0, hat: 0, hair: 0, outfit: 0 });

    expect(linked()).toBe(COMPANION_PROGRAM_LIMIT + 1);

    programs.use({ body: 0, hat: 0, hair: 1, outfit: 0 });

    expect(linked()).toBe(COMPANION_PROGRAM_LIMIT + 2);
  });
});
