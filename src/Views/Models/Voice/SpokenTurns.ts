/**
 * Hands-free opens the microphone after an answer only to a spoken request. A pick on the whiteboard keeps the way the
 * conversation goes; another chat starts with nothing said.
 */
export class SpokenTurns
{
  private spokenRequest = false;
  private answering = false;
  private ended = false;

  get answeringVoice(): boolean
  {
    return this.answering;
  }

  spoke(): void
  {
    this.spokenRequest = true;
  }

  picked(): void
  {
    this.spokenRequest = this.answering;
  }

  turnStarted(): void
  {
    this.answering = this.spokenRequest;
    this.spokenRequest = false;
    this.ended = false;
  }

  turnEnded(): void
  {
    this.ended = true;
  }

  /** Asked once: true when a turn ended since the last ask with no turn `running`. */
  takeEnded(running: boolean): boolean
  {
    const ended = this.ended && !running;

    this.ended &&= running;

    return ended;
  }

  reset(): void
  {
    this.spokenRequest = false;
    this.answering = false;
    this.ended = false;
  }
}
