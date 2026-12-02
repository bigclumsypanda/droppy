import { NEW_WHITEBOARD_TOOL, PRESENTATION_TOOL_NAMES } from "@/Application/Agents/Config/PresentationToolConfig";
import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { SayScript } from "@/Application/Speech/Models/SayScript";
import { ASSISTANT_TURN_RECORD } from "../Config/AssistantTurnRecordConfig";

/**
 * Derived only from the persisted transcript, so it is byte-identical on every later turn and keeps the provider's
 * prompt-cache prefix stable.
 */
export class AssistantTurnRecord
{
  /** Null when the turn's text already says everything (no tools, clean finish). */
  static describe(message: ChatAssistantMessage): string | null
  {
    const lines = [...AssistantTurnRecord.presentationLines(message.tools), ...AssistantTurnRecord.toolLines(message.tools), ...AssistantTurnRecord.endingLines(message)];

    if (lines.length === 0) {
      return null;
    }

    return [ASSISTANT_TURN_RECORD.open, ASSISTANT_TURN_RECORD.heading, ...lines.map((line) => `- ${line}`), ASSISTANT_TURN_RECORD.close].join("\n");
  }

  private static toolLines(tools: readonly ChatToolActivity[]): string[]
  {
    const lines: string[] = [];

    const changes = tools
      .filter((tool) => tool.kind === "mutation" && tool.status === "succeeded")
      .map((tool) => AssistantTurnRecord.clip(tool.summary ?? tool.toolName, ASSISTANT_TURN_RECORD.maxSummaryChars));

    const reads = AssistantTurnRecord.countByName(tools.filter((tool) => tool.kind === "read" && tool.status === "succeeded" && !PRESENTATION_TOOL_NAMES.has(tool.toolName)));
    const failed = tools.filter((tool) => tool.status === "failed" || tool.status === "conflict");
    // Failures keep their reason, so a later turn can tell what went wrong and why.
    const explained = failed.filter((tool) => (tool.detail?.trim() ?? "").length > 0).slice(0, ASSISTANT_TURN_RECORD.maxExplainedFailures);
    const otherFailures = AssistantTurnRecord.countByName(failed.filter((tool) => !explained.includes(tool)));

    for (const change of changes.slice(0, ASSISTANT_TURN_RECORD.maxChanges)) {
      lines.push(`${ASSISTANT_TURN_RECORD.changed}: ${change}`);
    }

    if (changes.length > ASSISTANT_TURN_RECORD.maxChanges) {
      lines.push(`${ASSISTANT_TURN_RECORD.changed}: +${changes.length - ASSISTANT_TURN_RECORD.maxChanges} more`);
    }

    if (reads.length > 0) {
      lines.push(`${ASSISTANT_TURN_RECORD.read}: ${reads}`);
    }

    for (const tool of explained) {
      lines.push(`${ASSISTANT_TURN_RECORD.failed}: ${tool.toolName} (${AssistantTurnRecord.clip(tool.detail ?? "", ASSISTANT_TURN_RECORD.maxErrorChars)})`);
    }

    if (otherFailures.length > 0) {
      lines.push(`${ASSISTANT_TURN_RECORD.failed}: ${otherFailures}`);
    }

    return lines;
  }

  private static presentationLines(tools: readonly ChatToolActivity[]): string[]
  {
    const done = tools.filter((tool) => tool.status === "succeeded" && PRESENTATION_TOOL_NAMES.has(tool.toolName));
    const said = done.filter((tool) => tool.toolName === "say").map((tool) => SayScript.text(AssistantTurnRecord.input(tool))).filter((text) => text.length > 0).join(" ");
    // A new whiteboard is part of what was shown (it tells where the whiteboard began); ending voice input is not.
    const shown = done.filter((tool) => tool.toolName.startsWith("show_") || tool.toolName === NEW_WHITEBOARD_TOOL).map((tool) => AssistantTurnRecord.shownLabel(tool));
    const lines: string[] = [];

    if (said.length > 0) {
      lines.push(`${ASSISTANT_TURN_RECORD.said}: "${AssistantTurnRecord.clip(said, ASSISTANT_TURN_RECORD.maxSaidChars)}"`);
    }

    if (shown.length > 0) {
      lines.push(`${ASSISTANT_TURN_RECORD.shown}: ${shown.join("; ")}`);
    }

    return lines;
  }

  /** `show_choices "Next?" [Yes | No]`, `show_svg "Diagram"`, `show_markdown "## Table…"`. */
  private static shownLabel(tool: ChatToolActivity): string
  {
    const keys = tool.toolName === "show_choices" ? ["question"] : ["title", "markdown", "caption", "fileId"];
    const about = keys.map((key) => AssistantTurnRecord.field(tool, key)).find((value) => value.length > 0) ?? "";

    const options = tool.toolName === "show_choices" ? AssistantTurnRecord.options(tool) : "";
    const label = about.length > 0 ? ` "${AssistantTurnRecord.clip(about, ASSISTANT_TURN_RECORD.maxSummaryChars)}"` : "";

    const area = AssistantTurnRecord.field(tool, "area");

    return `${tool.toolName}${label}${options}${area.length > 0 ? ` at ${area.toUpperCase()}` : ""}`;
  }

  private static options(tool: ChatToolActivity): string
  {
    const options = AssistantTurnRecord.input(tool)["options"];

    if (!Array.isArray(options)) {
      return "";
    }

    const labels = (options as unknown[]).flatMap((option) => {
      const label = typeof option === "object" && option !== null ? (option as Record<string, unknown>)["label"] : undefined;

      return typeof label === "string" && label.length > 0 ? [label] : [];
    });

    return labels.length > 0 ? ` [${labels.join(" | ")}]` : "";
  }

  private static field(tool: ChatToolActivity, key: string): string
  {
    const value = AssistantTurnRecord.input(tool)[key];

    return typeof value === "string" ? value.trim() : "";
  }

  private static input(tool: ChatToolActivity): Readonly<Record<string, unknown>>
  {
    try {
      const parsed: unknown = JSON.parse(tool.input ?? "{}");

      return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
    } catch {
      return {};
    }
  }

  private static endingLines(message: ChatAssistantMessage): string[]
  {
    const lines: string[] = [];

    switch (message.status) {
      case "cancelled":
        lines.push(ASSISTANT_TURN_RECORD.cancelled);
        break;

      case "interrupted":
      case "streaming":
        lines.push(ASSISTANT_TURN_RECORD.interrupted);
        break;

      case "error":
        lines.push(AssistantTurnRecord.errorLine(message));
        break;

      case "complete":
        break;
    }

    if (message.truncated) {
      lines.push(ASSISTANT_TURN_RECORD.truncated);
    }

    return lines;
  }

  private static errorLine(message: ChatAssistantMessage): string
  {
    const detail = message.error?.message.trim() ?? "";

    if (detail.length === 0) {
      return `${ASSISTANT_TURN_RECORD.error}.`;
    }

    return `${ASSISTANT_TURN_RECORD.error}: ${AssistantTurnRecord.clip(detail, ASSISTANT_TURN_RECORD.maxErrorChars)}`;
  }

  /** "read_project_file ×2, load_skill" in first-use order. */
  private static countByName(tools: readonly ChatToolActivity[]): string
  {
    const counts = new Map<string, number>();

    for (const tool of tools) {
      counts.set(tool.toolName, (counts.get(tool.toolName) ?? 0) + 1);
    }

    return [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)).join(", ");
  }

  private static clip(text: string, limit: number): string
  {
    const singleLine = text.replace(/\s+/g, " ").trim();

    return singleLine.length > limit ? `${singleLine.slice(0, limit - 1)}…` : singleLine;
  }
}
