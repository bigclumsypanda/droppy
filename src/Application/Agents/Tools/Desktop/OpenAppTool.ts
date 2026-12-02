import type { DesktopPort } from "@/Application/Ports/Interfaces/DesktopPort";

import type { DroppyBoundTool } from "../../Interfaces/DroppyBoundTool";
import { AgentToolValidation } from "../AgentToolValidation";
import type { DesktopSession } from "./DesktopSession";
import { DesktopToolBinding } from "./DesktopToolBinding";

/** Its window is waited for and becomes the window the next actions go to. */
export class OpenAppTool
{
  static create(port: DesktopPort, session: DesktopSession): DroppyBoundTool
  {
    return DesktopToolBinding.bind(
      port,
      AgentToolValidation.defineTool({
        name: "open_app",
        description:
          'Start a program on the user\'s computer and wait for its window, instead of run_command: name as the Start menu (macOS: Applications) shows it, in the user\'s language too ("Notepad", "Bloc-notes", "Editor", "Блокнот", "Calculator"); a name several programs share is not guessed, the answer lists them. path instead opens a file, folder or program by its path (a document opens in its own program). args: what to pass it; cwd: the folder it starts in. A program already running shows its window. Answers with its window read as screen_look reads it and a picture; screen_wait if it takes longer to come.',
        inputSchema: AgentToolValidation.objectSchema({ name: { type: "string" }, path: { type: "string" }, args: { type: "string" }, cwd: { type: "string" } }, []),
        validateFields: (input) =>
          AgentToolValidation.nonEmptyString(input["name"]) || AgentToolValidation.nonEmptyString(input["path"]) ? null : "give name (the program as the system shows it) or path",
      }),
      async (input) => {
        const fields = Object.fromEntries(["name", "path", "args", "cwd"].filter((key) => AgentToolValidation.nonEmptyString(input[key])).map((key) => [key, String(input[key])]));
        const opened = await port.desktopOpenApp(fields);

        if (opened.window === null) {
          return { ok: true, summary: `${opened.done}.` };
        }

        session.follow(opened.window.handle);

        return session.answer(`${opened.done}.`);
      },
    );
  }
}
