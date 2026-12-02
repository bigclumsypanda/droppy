import { PRESENTATION_LIMITS, PRESENTATION_TOOL_NAMES } from "@/Application/Agents/Config/PresentationToolConfig";

import { CHAT_LIMITS } from "../Config/ChatLimits";
import { CHAT_TEXT_RULES } from "../Config/ChatTextRules";

/**
 * Unsafe embedded content (data URLs, long base64 runs, raw SVG) becomes language-neutral markers; the persisted
 * transcript never carries raw SVG or binary payloads.
 */
export class ChatTextBounder
{
  private static readonly DATA_URL = new RegExp(CHAT_TEXT_RULES.dataUrlPattern, "g");
  private static readonly BASE64_RUN = new RegExp(CHAT_TEXT_RULES.base64RunPattern, "g");
  private static readonly SVG_TAG_GLOBAL = new RegExp(CHAT_TEXT_RULES.svgTagPattern, "gi");
  private static readonly SVG_TAG_TEST = new RegExp(CHAT_TEXT_RULES.svgTagPattern, "i");

  static clampText(text: string, maxChars: number = CHAT_LIMITS.textMaxChars): string
  {
    const safe = ChatTextBounder.neutralize(text);

    if (safe.length <= maxChars) {
      return safe;
    }

    return `${safe.slice(0, Math.max(0, maxChars - 16))}…[+${safe.length - maxChars + 16}]`;
  }

  /**
   * Raw SVG becomes an object-name hint when one is recognizable; never English prose: the UI composes the localized
   * label from the tool name, and mutation object names come through `affectedIds`.
   */
  static compactToolSummary(raw: string | null): string | null
  {
    if (raw === null) {
      return null;
    }

    const hasSvg = ChatTextBounder.SVG_TAG_TEST.test(raw);
    const safe = ChatTextBounder.neutralize(raw);
    const collapsed = safe.replace(/\s+/g, " ").trim();

    if (collapsed.length === 0) {
      return null;
    }

    if (hasSvg) {
      // SVG payloads never become prose summaries.
      return null;
    }

    if (collapsed.length <= CHAT_LIMITS.summaryMaxChars) {
      return collapsed;
    }

    return `${collapsed.slice(0, CHAT_LIMITS.summaryMaxChars - 1)}…`;
  }

  static clampToolDetail(detail: string | null): string | null
  {
    if (detail === null) {
      return null;
    }

    const safe = ChatTextBounder.neutralize(detail);
    let collapsed = safe;

    if (ChatTextBounder.SVG_TAG_TEST.test(safe)) {
      collapsed = safe.replace(ChatTextBounder.SVG_TAG_GLOBAL, CHAT_TEXT_RULES.svgMarker);
    }

    if (collapsed.length <= CHAT_LIMITS.detailMaxChars) {
      return collapsed;
    }

    return `${collapsed.slice(0, CHAT_LIMITS.detailMaxChars - 1)}…`;
  }

  /**
   * A presentation call's input is what the whiteboard redraws when the chat is reopened, so it is kept whole up to its own
   * bound; any other input is bounded and neutralized.
   */
  static toolInput(toolName: string, input: string | null): string | null
  {
    if (input === null || !PRESENTATION_TOOL_NAMES.has(toolName)) {
      return ChatTextBounder.clampToolDetail(input);
    }

    return input.length <= PRESENTATION_LIMITS.storedArgumentChars ? input : null;
  }

  /** Without bounding the length. */
  static neutralize(text: string): string
  {
    let out = text.replace(ChatTextBounder.DATA_URL, CHAT_TEXT_RULES.imageMarker);
    out = out.replace(ChatTextBounder.BASE64_RUN, (run) => `[+${run.length}]`);

    if (ChatTextBounder.SVG_TAG_TEST.test(out)) {
      out = out.replace(ChatTextBounder.SVG_TAG_GLOBAL, CHAT_TEXT_RULES.svgMarker);
    }

    return out;
  }
}
