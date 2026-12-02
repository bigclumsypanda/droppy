import type { CompanionProgram } from "./CompanionProgramParts";

export interface CompanionProgramBuilding
{
  readonly made: CompanionProgram;
  ready: boolean;
  /** Kept until the program is settled, so a failure can say what the compiler said. */
  fragment: WebGLShader | null;
}
