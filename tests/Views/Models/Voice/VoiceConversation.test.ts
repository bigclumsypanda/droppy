import { describe, expect, it } from "vitest";

import { AgentEventTap } from "@/Application/Agents/Models/AgentEventTap";
import { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import type { DroppyAgentEvent } from "@/Application/Agents/Types/DroppyAgentEvent";
import { DEFAULT_SPEECH_PREFERENCE } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import { HeardAudioRelay } from "@/Application/Speech/Models/HeardAudioRelay";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

const CHAT = "chat-hushed-turn";

function conversation(): { readonly voice: VoiceConversation; readonly tap: AgentEventTap; readonly event: (event: Partial<DroppyAgentEvent>) => void }
{
  const voice = new VoiceConversation(new MockNativeBridge(), () => DEFAULT_SPEECH_PREFERENCE, new HeardAudioRelay(), new ConversationNotes());
  const tap = new AgentEventTap();

  voice.connect({ send: () => undefined, cutIn: () => undefined, typing: () => false, chatId: () => CHAT });
  voice.attach(tap);

  return { voice, tap, event: (event) => tap.emit({ kind: "event", chatId: CHAT, event: { stepNumber: 1, ...event } as DroppyAgentEvent }) };
}

describe("VoiceConversation", () => {
  it("does not look busy in a turn a deed began, even while its words are being made", () => {
    const { voice, tap, event } = conversation();

    voice.hush(true);
    tap.emit({ kind: "started", chatId: CHAT });
    expect(voice.hushed).toBe(true);
    expect(voice.snapshot().phase).toBe("idle");

    event({ type: "tool-call-delta", toolCallId: "say-1", toolName: "say", input: "{" });
    expect(voice.snapshot().phase).toBe("idle");
  });

  it("looks busy again once other news or words reach the turn", () => {
    const { voice, tap, event } = conversation();

    voice.hush(true);
    tap.emit({ kind: "started", chatId: CHAT });
    event({ type: "tool-requested", toolCallId: "read-1", toolName: "read_file", input: "{}" });
    expect(voice.snapshot().phase).toBe("idle");

    event({ type: "steered", messages: [] });
    expect(voice.snapshot().phase).toBe("thinking");
  });

  it("keeps the next turn plain when the deed came while it worked, or the turn ended unspoken", () => {
    const { voice, tap } = conversation();

    tap.emit({ kind: "started", chatId: CHAT });
    voice.hush(true);
    tap.emit({ kind: "ended", chatId: CHAT, failed: false });
    tap.emit({ kind: "started", chatId: CHAT });
    expect(voice.hushed).toBe(false);
    expect(voice.snapshot().phase).toBe("thinking");

    tap.emit({ kind: "ended", chatId: CHAT, failed: false });
    voice.hush(true);
    tap.emit({ kind: "started", chatId: CHAT });
    tap.emit({ kind: "ended", chatId: CHAT, failed: false });
    expect(voice.hushed).toBe(false);
  });
});
