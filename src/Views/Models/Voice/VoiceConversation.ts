import { WATCH_SCREEN_TOOL } from "@/Application/Agents/Config/AgentToolNames";
import { STOP_LISTENING_TOOL } from "@/Application/Agents/Config/PresentationToolConfig";
import type { ShownBlock } from "@/Application/Agents/Interfaces/ShownBlock";
import type { AgentEventTap } from "@/Application/Agents/Models/AgentEventTap";
import type { ConversationNotes } from "@/Application/Agents/Models/ConversationNotes";
import type { AgentTurnSignal } from "@/Application/Agents/Types/AgentTurnSignal";
import type { SpeechPort } from "@/Application/Ports/Interfaces/SpeechPort";
import type { SpeechPreference } from "@/Application/Preferences/Interfaces/SpeechPreference";
import type { HeardAudioRelay } from "@/Application/Speech/Models/HeardAudioRelay";

import { AgentActivity } from "./AgentActivity";
import { AgentVoice } from "./AgentVoice";
import { BargeInJudge } from "./BargeInJudge";
import { SILENT_SPEECH } from "./Config/VoiceConfig";
import { FollowedTurn } from "./FollowedTurn";
import type { HeardSpeech } from "./Interfaces/HeardSpeech";
import type { SaidLine } from "./Interfaces/SaidLine";
import type { Utterance } from "./Interfaces/Utterance";
import type { VoiceChat } from "./Interfaces/VoiceChat";
import type { VoicePhase, VoiceSnapshot } from "./Interfaces/VoiceSnapshot";
import { ListeningAfterAnswer } from "./ListeningAfterAnswer";
import { SpokenTurns } from "./SpokenTurns";
import { UtteranceOutbox } from "./UtteranceOutbox";
import { VoiceEar } from "./VoiceEar";
import { VoiceSnapshotStore } from "./VoiceSnapshotStore";

/**
 * While Droppy thinks or speaks the open microphone is only guarded. The user cutting in (voice, Esc, Skip) stops the
 * voice at once, leaves the rest unsaid and notes for the agent how much was heard; by voice it also ends the turn
 * being generated. While watching the screen (`watch_screen`) the floor is the user's between remarks.
 *
 * The orb reads `level()` every frame without re-rendering anything.
 */
export class VoiceConversation
{
  private readonly preference: () => SpeechPreference;
  private readonly outbox: UtteranceOutbox;
  private readonly notes: ConversationNotes;
  readonly agent: AgentVoice;
  private readonly ear: VoiceEar;
  private readonly store = new VoiceSnapshotStore();
  private chat: VoiceChat | null = null;
  private running = false;
  private cutIn = false;
  private closing = false;
  private replaying = false;
  /** `watch_screen`: such a turn holds no floor of its own. */
  private watching = false;
  private quietNext = false;
  private readonly turns = new SpokenTurns();
  private detachTap: (() => void) | null = null;
  private readonly followed = new FollowedTurn();
  readonly activity = new AgentActivity();
  hushed = false;

  constructor(speech: SpeechPort, preference: () => SpeechPreference, heardAudio: HeardAudioRelay, notes: ConversationNotes)
  {
    this.preference = preference;
    this.notes = notes;
    this.outbox = new UtteranceOutbox(heardAudio, preference);

    this.agent = new AgentVoice(speech, preference, {
      said: (sentence, clock) => {
        this.hushed = false;
        this.store.say(sentence, clock);
      },
      cues: (cues) => this.store.update({ cues }),
      idle: () => this.settle(),
    });

    this.ear = new VoiceEar(speech, preference, {
      heard: (heard) => this.store.update({ heard }),
      opened: () => this.store.update({ listening: true, error: null, phase: this.busy ? this.store.current.phase : "listening" }),
      closed: (error) => this.store.update({ listening: false, heard: SILENT_SPEECH, phase: this.busy ? this.store.current.phase : "idle", ...(error === null ? {} : { error }) }),
      utterance: (utterance) => this.deliver(utterance),
      candidate: (heard) => this.weigh(heard),
    });
  }

  attach(tap: AgentEventTap): () => void
  {
    this.detachTap?.();
    this.detachTap = tap.subscribe((signal) => this.followed.pass(signal, this.chat?.chatId() ?? null, (admitted) => this.onTurn(admitted)));

    return () => {
      this.detachTap?.();
      this.detachTap = null;
    };
  }

  sendText(text: string): void
  {
    this.turns.picked();
    this.outbox.deliverText(text);
  }

  /** Null when there is none. */
  connect(chat: VoiceChat | null): void
  {
    this.outbox.connect(chat?.send ?? null);
    this.chat = chat;
  }

  snapshot(): VoiceSnapshot
  {
    return this.store.current;
  }

  subscribe(listener: () => void): () => void
  {
    return this.store.subscribe(listener);
  }

  /** Droppy's voice while it speaks, else the user's microphone. */
  level(): number
  {
    return this.agent.sounding ? this.agent.level() : this.ear.level();
  }

  noteWhiteboard(lines: readonly string[], blocks?: ReadonlyMap<number, ShownBlock>): void
  {
    this.notes.setWhiteboard(lines, blocks);
  }

  clearCaptions(): void
  {
    this.turns.reset();
    this.notes.reset();
    this.followed.leave();
    this.activity.reset();
    this.agent.silence();
    this.store.update({ sentences: [], heard: SILENT_SPEECH });
    this.settle();
  }

  /** Shut by hand, it stays shut: hands-free opens it again only after the user opens it. */
  async toggleListening(): Promise<void>
  {
    if (this.ear.open) {
      await this.ear.stop();

      return;
    }

    await this.agent.unlock();
    await this.ear.start(this.busy);
  }

  noteTakeover(): void
  {
    this.notes.tookOver();
  }

  interrupt(): void
  {
    this.cut();
  }

  /** Through the same voice as a turn (captions, Esc), sending nothing to the model. */
  replay(line: Pick<SaidLine, "spoken" | "emotion" | "language">): void
  {
    if (this.running || line.spoken.trim().length === 0) {
      return;
    }

    this.replaying = true;
    this.store.update({ sentences: [], error: null });
    this.ear.follow(true);
    void this.agent.replay(line).then(() => this.settle());
  }

  hush(on: boolean): void
  {
    this.quietNext = on && !this.running;
  }

  dispose(): void
  {
    this.detachTap?.();
    this.ear.dispose();
    this.agent.dispose();
  }

  /** A turn is being generated (not one only watching the screen), or its speech is playing or about to. */
  private get busy(): boolean
  {
    return (this.running && !this.watching) || this.agent.busy;
  }

  private onTurn(signal: AgentTurnSignal): void
  {
    this.activity.hear(signal);

    if (signal.kind === "started") {
      this.turns.turnStarted();
      this.running = true;
      this.cutIn = false;
      this.closing = false;
      this.replaying = false;
      this.watching = false;
      this.hushed = this.quietNext;
      this.quietNext = false;
      this.agent.begin();
      this.ear.follow(true);
      this.store.update({ phase: this.hushed ? this.store.current.phase : "thinking", sentences: [], error: null });

      return;
    }

    if (signal.kind === "event") {
      this.closing ||= signal.event.type === "tool-requested" && signal.event.toolName === STOP_LISTENING_TOOL;

      if (this.hushed && signal.event.type === "steered") {
        this.hushed = false;
        this.store.update({ phase: "thinking" });
      }

      this.agent.handle(signal.event);
      this.watch(signal.event);

      return;
    }

    this.running = false;
    this.watching = false;
    this.turns.turnEnded();

    if (this.hushed) {
      this.hushed = false;
      this.store.update({});
    }

    // The last sentences may still be in synthesis: settle once they are queued (playback ending settles too).
    void this.agent.end(() => !this.running).then(() => this.settle());
  }

  /** Watching, the turn gives the floor to the user once Droppy is quiet; a glance coming back takes it again. */
  private watch(event: { readonly type: string; readonly toolName?: string }): void
  {
    if (event.toolName !== WATCH_SCREEN_TOOL || (event.type !== "tool-execution-started" && event.type !== "tool-result")) {
      return;
    }

    this.watching = event.type === "tool-execution-started";

    if (this.watching) {
      this.settle();

      return;
    }

    this.ear.follow(true);
    this.store.update({ phase: "thinking" });
  }

  /** The user cutting in stops it and ends the turn being generated; Droppy's own voice coming back is dropped. */
  private weigh(heard: HeardSpeech): boolean
  {
    const verdict = BargeInJudge.judge([...heard.finals, heard.partial].join(" "), this.agent.text());

    if (verdict !== "interrupt") {
      return verdict === "wait";
    }

    // Droppy goes on under the user's voice, lowered as a compressor ducks music. The turn goes on, so the desktop it works
    // on stays its own without being kept.
    this.cutIn = true;
    this.agent.duck(true);
    this.chat?.cutIn();
    this.ear.follow(false);

    return true;
  }

  private deliver(utterance: Utterance): void
  {
    // Said over Droppy, what came back of its own voice is not the user's request.
    const echo = this.cutIn && BargeInJudge.judge(utterance.text, this.agent.text()) === "echo";
    const ducked = this.cutIn;
    this.cutIn = false;

    // Said: the voice comes back, and while Droppy still speaks the microphone weighs what it hears again.
    if (ducked) {
      this.agent.duck(false);
      this.ear.follow(this.busy);
    }

    if (!echo) {
      this.turns.spoke();
      this.outbox.deliver(utterance);
    }
  }

  /** The agent is told how much of its answer was heard. */
  private cut(): void
  {
    const answering = this.busy && !this.replaying;

    this.store.cut(this.agent.now());
    const heard = this.agent.cut();

    // A replay is not an answer: cutting it short tells the agent nothing.
    if (answering) {
      this.notes.interruptedAfter(heard);
    }

    this.settle();
  }

  private settle(): void
  {
    // A sentence still in synthesis will sound in a moment: the floor stays Droppy's until it has.
    if (this.busy) {
      return;
    }

    this.replaying = false;

    const state = { answered: this.turns.takeEnded(this.running), handsFree: this.preference().autoListen, cutIn: this.cutIn, typing: this.chat?.typing() === true };
    const next = ListeningAfterAnswer.next(state, this.ear, this.turns, this.store.current);

    // `stop_listening` (what was being said is dropped), or a one-request microphone after its answer.
    if (this.closing || next === "close") {
      void this.ear.stop(this.closing);
      this.closing = false;
    }

    this.ear.follow(false);
    const phase: VoicePhase = this.ear.open ? "listening" : "idle";

    if (this.store.current.phase !== phase) {
      this.store.update({ phase });
    }

    if (next === "open") {
      void this.ear.start(false);
    }
  }
}
