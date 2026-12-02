/**
 * Only the always-loaded instructions and the skill catalog (name + description) reach the system prompt; skill bodies
 * and resources are disclosed on demand through tool calls. Nothing here is a host path or code.
 */
export interface AgentProjectSkillCatalogEntry
{
  readonly name: string;
  readonly description: string;
  readonly path?: string;
}

export interface AgentProjectSkillResourceIndexEntry
{
  readonly path: string;
  readonly contentType: string;
}

export interface AgentProjectSkillDocument
{
  readonly name: string;
  readonly description: string;
  readonly body: string;
  readonly resources: readonly AgentProjectSkillResourceIndexEntry[];
}

export interface AgentProjectSkillResourceDocument
{
  readonly path: string;
  readonly contentType: string;
  readonly content: string;
}

export interface AgentProjectResources
{
  /** "" when not described. */
  readonly description: string;
  /** `AGENTS.md` semantics; "" when unset. */
  readonly instructions: string;
  readonly skills: readonly AgentProjectSkillCatalogEntry[];
  /** Null if unknown or disabled. */
  readonly loadSkill: (name: string) => Promise<AgentProjectSkillDocument | null>;
  /** Null if absent. */
  readonly readSkillResource: (skill: string, path: string) => Promise<AgentProjectSkillResourceDocument | null>;
}
