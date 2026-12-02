import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import { markdown } from "@codemirror/lang-markdown";
import { yamlFrontmatter } from "@codemirror/lang-yaml";
import { bracketMatching, syntaxHighlighting } from "@codemirror/language";
import { highlightSelectionMatches, search, searchKeymap } from "@codemirror/search";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, keymap, placeholder as placeholderText } from "@codemirror/view";
import { classHighlighter } from "@lezer/highlight";
import { useEffect, useRef } from "react";

import { cn } from "@/Views/Lib/Cn/cn";
import { InlineStyleNonce } from "@/Views/Lib/Csp/InlineStyleNonce";

type CodeLanguage = "markdown" | "json";

function language(kind: CodeLanguage): Extension
{
  return kind === "json" ? json() : yamlFrontmatter({ content: markdown() });
}

/**
 * Colors come from the `.cm-*` and `tok-*` rules in `index.css`, so it draws under the window's CSP. The editor
 * follows a new `value` only when it differs from what it holds.
 */
export function CodeEditor({ value, onChange, onSave, kind, placeholder, label, className }: {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onSave?: () => void;
  readonly kind: CodeLanguage;
  readonly placeholder?: string;
  readonly label: string;
  readonly className?: string;
})
{
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const handlers = useRef({ onChange, onSave });

  useEffect(() => {
    handlers.current = { onChange, onSave };
  }, [onChange, onSave]);

  useEffect(() => {
    const host = hostRef.current;

    if (host === null) {
      return;
    }

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          EditorView.cspNonce.of(InlineStyleNonce.current(document)),
          history(),
          search({ top: true }),
          highlightSelectionMatches(),
          bracketMatching(),
          syntaxHighlighting(classHighlighter),
          EditorView.lineWrapping,
          language(kind),
          ...(placeholder === undefined ? [] : [placeholderText(placeholder)]),
          EditorView.contentAttributes.of({ "aria-label": label }),
          keymap.of([
            {
              key: "Mod-s",
              preventDefault: true,
              run: () => {
                handlers.current.onSave?.();

                return true;
              },
            },
            ...defaultKeymap,
            ...historyKeymap,
            ...searchKeymap,
            indentWithTab,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              handlers.current.onChange(update.state.doc.toString());
            }
          }),
        ],
      }),
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // The editor is built once per language; the text follows below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  useEffect(() => {
    const view = viewRef.current;

    if (view !== null && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={hostRef} className={cn("droppy-code-editor overflow-hidden rounded-md border bg-muted/40 text-xs", className)} data-testid="code-editor" />;
}
