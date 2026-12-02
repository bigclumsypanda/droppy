import { useAui } from "@assistant-ui/react";
import { type KeyboardEvent, useContext, useRef } from "react";

import { PromptRecallContext } from "@/Views/Models/Chat/PromptRecallContext";

/**
 * Only in an empty composer: typing ends the recall, and a composer with words of its own keeps its arrows. Caught
 * before the editor moves the caret.
 */
export function usePromptRecall(): (event: KeyboardEvent) => void
{
  const aui = useAui();
  const recall = useContext(PromptRecallContext);
  const browsing = useRef<{ readonly list: readonly string[]; index: number; shown: string } | null>(null);
  const loading = useRef(false);

  return (event: KeyboardEvent): void => {
    const up = event.key === "ArrowUp";

    // Only the editor's own keys: a list opened from the composer (a model picker in a portal) keeps its arrows.
    const inEditor = event.target instanceof HTMLElement && event.target.isContentEditable;

    if (recall === null || !inEditor || (!up && event.key !== "ArrowDown") || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }

    const text = aui.composer.getState().text;
    const current = browsing.current !== null && browsing.current.shown === text ? browsing.current : null;

    if (current === null && (text.trim().length > 0 || !up)) {
      browsing.current = null;

      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const show = (state: { readonly list: readonly string[]; index: number; shown: string }, index: number): void => {
      if (index < 0) {
        browsing.current = null;
        aui.composer.setText("");

        return;
      }

      state.index = Math.min(index, state.list.length - 1);
      state.shown = state.list[state.index] ?? "";
      browsing.current = state;
      aui.composer.setText(state.shown);
    };

    if (current !== null) {
      show(current, current.index + (up ? 1 : -1));

      return;
    }

    if (loading.current) {
      return;
    }

    loading.current = true;

    void recall().then((list) => {
      if (list.length > 0 && aui.composer.getState().text.trim().length === 0) {
        show({ list, index: 0, shown: "" }, 0);
      }
    }).catch(() => undefined).finally(() => {
      loading.current = false;
    });
  };
}
