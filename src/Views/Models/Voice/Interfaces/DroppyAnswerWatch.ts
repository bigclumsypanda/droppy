/** Whether the agent of the chat on screen is answering now (thinking or speaking), and word when that changes. */
export interface DroppyAnswerWatch
{
  answering(): boolean;
  watch(listener: () => void): () => void;
}
