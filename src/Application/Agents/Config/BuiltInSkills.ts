import type { BuiltInSkill } from "../Interfaces/BuiltInSkill";
import droppyComputerUse from "./Skills/droppy-computer-use.md?raw";
import droppyGuide from "./Skills/droppy-guide.md?raw";
import droppySetup from "./Skills/droppy-setup.md?raw";

export const LOAD_SKILL_TOOL = "load_skill";

/** Switchable; while it is on, the chat also has `read_settings`. */
export const GUIDE_SKILL = "droppy-guide";

/** Listed in every chat before the folder's own; a folder's skill of the same name is not listed. */
export const BUILT_IN_SKILLS: readonly BuiltInSkill[] = [
  {
    name: GUIDE_SKILL,
    description:
      "Using Droppy itself: what it can do, where each page, button and setting is and what it does, talking and the launcher, projects, shortcuts, and what to check when something does not work; with read_settings for the user's current settings. Use when the user asks how to do something in Droppy, what a setting does, where to find it, what Droppy can do, or wants their settings checked or explained.",
    body: droppyGuide,
    switchable: true,
  },
  {
    name: "droppy-setup",
    description:
      "Setting Droppy itself up: connecting MCP servers (local and remote, OAuth sign-in), adding skills and project instructions, where each setting lives, and blocks for what the user must run or open. Use when the user asks to connect a service or server, add a skill, or change how Droppy works.",
    body: droppySetup,
  },
  {
    name: "droppy-computer-use",
    description:
      "Working on the user's computer with the screen tools: reading a window as numbered controls, acting by number or menu path, steps, typing on any keyboard layout, pixels and close-ups for what has no number, drawing marks to explain, frames of motion, checking the result, and the pitfalls (windows run as administrator, macOS permissions, drawn interfaces). Use when the user asks you to do something in a program, on the screen or in a game, to show where something is, or to explain a window.",
    body: droppyComputerUse,
  },
];
