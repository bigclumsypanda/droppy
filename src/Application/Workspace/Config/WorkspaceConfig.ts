export const WORKSPACE_CONFIG = Object.freeze({
  mcpFile: ".mcp.json",
  skillFolders: [".agents/skills", ".claude/skills"] as const,
  commandFolders: [".agents/commands", ".claude/commands", ".opencode/commands"] as const,
  /** The first one found is read. */
  instructionFiles: ["AGENTS.md", "CLAUDE.md"] as const,
  /** Cut beyond this: it goes into every turn. */
  maxInstructionChars: 40_000,
  /** Writing one of these makes the folder's settings be read again. */
  settingsFile: /(?:^|[\\/])(?:\.mcp\.json|SKILL\.md|commands[\\/][^\\/]+\.md)$/u,
});
