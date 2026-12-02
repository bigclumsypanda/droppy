/** Shared by the UI, validators and the native side. */
export const PROJECT_LIMITS = {
  maxNameLength: 128,
  /** Sent with every chat: it stays short. */
  maxDescriptionLength: 4000,
  // `maxInstructionsBytes`/`maxSkillBodyBytes` are the outer ceiling; the enforced UI limits live in
  // `Application/Projects/Config/AgentResourceConfig` (20,000 / 64,000 chars). They differ on purpose: do not "fix"
  // one to match the other without a product decision.
  maxInstructionsBytes: 65536,
  maxSkillBodyBytes: 65536,
  maxSkillResourcesPerSkill: 32,
  maxMcpServersPerProject: 16,
} as const;
