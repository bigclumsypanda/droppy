import type { SlashCommands } from "../SlashCommands";
import type { SlashCommand } from "./SlashCommand";

export interface SlashCommandsOffer
{
  readonly commands: SlashCommands;
  readonly offered: readonly SlashCommand[];
}
