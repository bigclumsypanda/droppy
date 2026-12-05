import { TURN_STOPPED_NOTE } from "@/Application/Agents/Config/TurnStopConfig";
import { TurnMachine } from "@/Application/Agents/Models/TurnMachine";
import type { TurnEffect } from "@/Application/Agents/Types/TurnEffect";
import type { TurnSignal } from "@/Application/Agents/Types/TurnSignal";

import type { OutgoingMessage } from "./Interfaces/OutgoingMessage";
import type { TurnConductorParts } from "./Interfaces/TurnConductorParts";

/** One signal after another, in the order they came, so no message overtakes another. */
export class TurnConductor
{
  private readonly parts: TurnConductorParts;
  private chain: Promise<void> = Promise.resolve();
  private toldStop = false;

  constructor(parts: TurnConductorParts)
  {
    this.parts = parts;
  }

  /** `message` goes with a message signal (and a new chat's first words). */
  signal(signal: TurnSignal, message?: OutgoingMessage): Promise<void>
  {
    const run = this.chain.then(async () => {
      for (const effect of TurnMachine.decide(signal, { ...this.parts.state(), toldStop: this.toldStop })) {
        await this.apply(effect, message);
      }
    });

    this.chain = run.catch((error: unknown) => console.warn("[droppy] the conversation could not take what came", error));

    return this.chain;
  }

  private async apply(effect: TurnEffect, message: OutgoingMessage | undefined): Promise<void>
  {
    switch (effect) {
      case "stop-turn":
        await this.parts.stopTurn();

        return;

      case "tell-stopped":
        await this.tellStopped();

        return;

      case "open-new-chat":
        await this.parts.openNewChat();

        return;

      case "send":
        if (message !== undefined && (message.text.length > 0 || message.attachments.length > 0)) {
          this.toldStop = false;
          this.release(message);
          await this.parts.send(message);
        }

        return;

      case "queue":
        this.queue(message);

        return;

      case "yield-control":
        this.parts.yieldTools("control");

        return;

      case "yield-waiting":
        this.parts.yieldTools("waiting");

        return;

      case "yield-any":
        this.parts.yieldTools("any");

        return;

      case "duck":
        this.parts.duck();

        return;
    }
  }

  private release(message: OutgoingMessage): void
  {
    const chatId = this.parts.chatId();

    if (message.notice !== true && chatId !== null) {
      this.parts.queue.release(chatId);
    }
  }

  private async tellStopped(): Promise<void>
  {
    const chatId = this.parts.chatId();

    if (chatId !== null) {
      this.parts.queue.hold(chatId);
    }

    this.toldStop = true;
    await this.parts.send({ text: TURN_STOPPED_NOTE, attachments: [], notice: true });
  }

  /** With no saved chat there is nothing to wait in, so it goes now. */
  private queue(message: OutgoingMessage | undefined): void
  {
    if (message === undefined || (message.text.length === 0 && message.attachments.length === 0)) {
      return;
    }

    const chatId = this.parts.chatId();

    if (message.notice !== true) {
      this.toldStop = false;
    }

    if (chatId === null) {
      void this.parts.send(message);

      return;
    }

    this.parts.queue.add(chatId, message.text, message.attachments, message.notice === true);
  }
}
