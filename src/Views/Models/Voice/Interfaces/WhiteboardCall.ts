import type { WhiteboardCallState } from "../Types/WhiteboardCallState";

export interface WhiteboardCall
{
  readonly id: string;
  readonly name: string;
  readonly state: WhiteboardCallState;
}
