export interface CompanionPresetRecord
{
  readonly id: string;
  readonly name: string;
  /** JSON (`CompanionLook`). */
  readonly look: string;
  /** JSON (`CompanionPersona`). */
  readonly persona: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}
