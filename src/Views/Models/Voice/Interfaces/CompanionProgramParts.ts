/** The shader's codes: together they name the program. */
export interface CompanionProgramParts
{
  readonly body: number;
  readonly hat: number;
  readonly hair: number;
  readonly outfit: number;
}

export interface CompanionProgram
{
  readonly program: WebGLProgram;
  readonly uniforms: Map<string, WebGLUniformLocation | null>;
}
