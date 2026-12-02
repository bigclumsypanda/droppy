import { Check, X } from "lucide-react";
import { Fragment, useState } from "react";
import { useTranslation } from "react-i18next";

import { WhiteboardFormChecks } from "@/Application/Agents/Tools/Presentation/WhiteboardFormChecks";
import { InlineMarkdown } from "@/Views/Components/Chat/InlineMarkdown";
import { MarkdownText } from "@/Views/Components/Chat/MarkdownText";
import { Button } from "@/Views/Components/Ui/button";
import { Textarea } from "@/Views/Components/Ui/textarea";
import { cn } from "@/Views/Lib/Cn/cn";
import type { WhiteboardFormQuestion } from "@/Views/Models/Voice/Interfaces/WhiteboardFormQuestion";
import type { WhiteboardItem } from "@/Views/Models/Voice/Types/WhiteboardItem";
import { WhiteboardFormAnswers } from "@/Views/Models/Voice/WhiteboardFormAnswers";
import { WhiteboardFormText } from "@/Views/Models/Voice/WhiteboardFormText";

import { WhiteboardCard } from "./WhiteboardCards";

type Answer = readonly string[];

export function FormCard({ item, order, onAnswer, disabled, className }: {
  readonly item: Extract<WhiteboardItem, { kind: "form" }>;
  readonly order: number;
  readonly onAnswer: (text: string) => void;
  readonly disabled: boolean;
  readonly className?: string;
})
{
  const { t } = useTranslation("voice");
  const [draft, setDraft] = useState<readonly Answer[]>(() => item.questions.map((question) => WhiteboardFormAnswers.empty(question)));
  const [sent, setSent] = useState<readonly Answer[] | null>(null);
  const given = WhiteboardFormAnswers.parse(item.answer, item.number, item.questions) ?? sent;
  const answers = given ?? draft;
  const locked = disabled || given !== null;
  const started = draft.some((answer) => answer.some((value) => value.trim().length > 0));

  const change = (index: number, answer: Answer): void => setDraft((current) => current.map((old, at) => at === index ? answer : old));

  const submit = (): void => {
    setSent(draft);
    onAnswer(WhiteboardFormAnswers.format(item.number, item.questions, draft));
  };

  return (
    <WhiteboardCard kind="form" heading={item.title} meta={t("whiteboard.formQuestions", { count: item.questions.length })} order={order} className={className}>
      <div className="flex flex-1 flex-col gap-4 px-5 py-4">
        {item.intro !== null && <MarkdownText text={item.intro} className="text-sm leading-relaxed" />}
        <ol className="flex flex-col gap-4">
          {item.questions.map((question, index) => {
            const mark = item.marks?.find((candidate) => candidate.question === index + 1) ?? null;
            const grade = mark?.ok ?? (given === null ? null : WhiteboardFormAnswers.grade(question, answers[index] ?? []));

            return (
              <li key={index} className="flex gap-3">
                <span
                  className={cn(
                    "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium tabular-nums",
                    grade === true && "bg-success/15 text-success",
                    grade === false && "bg-destructive/15 text-destructive",
                  )}
                  aria-label={grade === null ? undefined : t(grade ? "whiteboard.formRight" : "whiteboard.formWrong")}
                >
                  {grade === null && index + 1}
                  {grade === true && <Check aria-hidden="true" className="size-3.5" />}
                  {grade === false && <X aria-hidden="true" className="size-3.5" />}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <FormQuestionBody question={question} answer={answers[index] ?? []} locked={locked} reveal={given !== null} onChange={(answer) => change(index, answer)} />
                  {mark?.note !== null && mark?.note !== undefined && (
                    <p className="text-xs text-muted-foreground">
                      <InlineMarkdown text={mark.note} />
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className="flex shrink-0 justify-end border-t px-3 py-2">
        <Button type="button" size="sm" disabled={locked || !started} onClick={submit}>
          {given === null ? t("whiteboard.formSubmit") : t("whiteboard.formSent")}
        </Button>
      </div>
    </WhiteboardCard>
  );
}

function FormQuestionBody({ question, answer, locked, reveal, onChange }: {
  readonly question: WhiteboardFormQuestion;
  readonly answer: Answer;
  readonly locked: boolean;
  readonly reveal: boolean;
  readonly onChange: (answer: Answer) => void;
})
{
  const { t } = useTranslation("voice");
  const blanks = WhiteboardFormChecks.blanks(question.text);

  if (blanks > 0) {
    const parts = WhiteboardFormText.pieces(question.text);

    return (
      <div className="text-sm leading-8">
        {parts.map((part, index) => (
          <Fragment key={index}>
            <InlineMarkdown text={part} />
            {index < parts.length - 1 && (
              <input
                type="text"
                value={answer[index] ?? ""}
                disabled={locked}
                aria-label={t("whiteboard.formBlank", { number: index + 1 })}
                onChange={(event) => onChange(Array.from({ length: blanks }, (_, at) => at === index ? event.target.value : answer[at] ?? ""))}
                className="mx-1 inline-block h-7 w-24 rounded-md border border-input bg-transparent px-2 text-center align-middle text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-80 dark:bg-input/30"
              />
            )}
          </Fragment>
        ))}
      </div>
    );
  }

  return (
    <>
      <MarkdownText text={question.text} className="text-sm leading-relaxed" />
      {question.options === null && (
        <Textarea
          value={answer[0] ?? ""}
          disabled={locked}
          rows={2}
          aria-label={t("whiteboard.formAnswer")}
          placeholder={t("whiteboard.formAnswer")}
          onChange={(event) => onChange([event.target.value])}
          className="min-h-10 text-sm"
        />
      )}
      {question.options !== null && <FormOptions question={question} answer={answer} locked={locked} reveal={reveal} onChange={onChange} />}
    </>
  );
}

function FormOptions({ question, answer, locked, reveal, onChange }: {
  readonly question: WhiteboardFormQuestion;
  readonly answer: Answer;
  readonly locked: boolean;
  readonly reveal: boolean;
  readonly onChange: (answer: Answer) => void;
})
{
  const right = reveal && question.answer !== null ? new Set(question.answer.split(/[,\s]+/u)) : null;

  return (
    <div className="flex flex-wrap gap-2" role="group">
      {(question.options ?? []).map((option, index) => {
        const value = String(index + 1);
        const chosen = answer.includes(value);

        return (
          <button
            key={value}
            type="button"
            aria-pressed={chosen}
            disabled={locked}
            onClick={() => {
              if (question.multiple) {
                onChange(chosen ? answer.filter((other) => other !== value) : [...answer, value].sort());
              } else {
                onChange([value]);
              }
            }}
            className={cn(
              "flex min-h-9 items-center gap-2 rounded-lg border bg-background px-3 py-1.5 text-left text-sm outline-none transition-colors hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none",
              chosen && "border-foreground/60 bg-accent",
              right?.has(value) === true && "border-success/60",
              locked && !chosen && right?.has(value) !== true && "opacity-50",
            )}
          >
            <span
              className={cn(
                "grid size-4 shrink-0 place-items-center border border-foreground/40",
                question.multiple ? "rounded-sm" : "rounded-full",
                chosen && "border-foreground bg-foreground text-background",
              )}
            >
              {chosen && <Check aria-hidden="true" className="size-3" />}
            </span>
            <InlineMarkdown text={option} />
          </button>
        );
      })}
    </div>
  );
}
