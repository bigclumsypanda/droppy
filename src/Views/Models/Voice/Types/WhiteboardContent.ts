import type { WhiteboardFormMark } from "../Interfaces/WhiteboardFormMark";
import type { WhiteboardFormQuestion } from "../Interfaces/WhiteboardFormQuestion";
import type { WhiteboardAction } from "./WhiteboardAction";

/** A frame is `ready` once its call has finished streaming, so it is staged once. */
export type WhiteboardContent =
  | {
    readonly kind: "choices";
    readonly question: string;
    readonly options: readonly { readonly label: string; readonly description?: string; readonly image?: string; readonly svg?: string }[];
    readonly multiple: boolean;
    /** Answer numbers from 1 (none: skipped); null while the agent has not recorded an answer. */
    readonly picked: readonly number[] | null;
  }
  | {
    readonly kind: "form";
    readonly title: string | null;
    readonly intro: string | null;
    readonly questions: readonly WhiteboardFormQuestion[];
    /** `mark_shown`; null while none were given. */
    readonly marks: readonly WhiteboardFormMark[] | null;
  }
  | {
    readonly kind: "action";
    readonly title: string | null;
    readonly text: string | null;
    /** Null while its call streams and the thing to do is not there yet. */
    readonly action: WhiteboardAction | null;
  }
  | { readonly kind: "markdown"; readonly title: string | null; readonly markdown: string }
  | { readonly kind: "html"; readonly title: string | null; readonly html: string; readonly ready: boolean }
  | { readonly kind: "svg"; readonly title: string | null; readonly svg: string; readonly ready: boolean }
  | { readonly kind: "image"; readonly title: string | null; readonly url: string | null; readonly query: string | null; readonly caption: string | null }
  | { readonly kind: "media"; readonly title: string | null; readonly path: string; readonly caption: string | null }
  | { readonly kind: "pronunciation"; readonly title: string | null; readonly items: readonly { readonly text: string; readonly language: string | null; readonly note: string | null }[] };
