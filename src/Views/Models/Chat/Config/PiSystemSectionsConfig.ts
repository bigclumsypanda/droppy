/**
 * A conversation opens with every section and later replaces one by name, so a name is part of stored conversations and
 * must not change; each section opens with its own heading so the model can relate an update to the original.
 */
export const PI_SYSTEM_SECTIONS = {
  instructions: "droppy-instructions",
  projectFiles: "project-files",
  chatAttachments: "chat-attachments",
  about: "about-project",
  project: "project-instructions",
  skills: "skills",
  experiments: "experiments",
  inquiry: "asking-the-user",
  user: "user-instructions",
} as const;
