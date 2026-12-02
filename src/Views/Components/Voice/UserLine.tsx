import { Fragment } from "react";

/**
 * Each word keeps its place while the recognizer revises its guess, so only new or changed words fade in and the
 * line settles instead of flickering.
 */
export function UserLine({ finals, partial, live, label }: {
  readonly finals: string;
  readonly partial: string;
  readonly live: boolean;
  readonly label: string;
})
{
  const saying = finals.length > 0 || partial.length > 0;

  if (!saying && !live) {
    return null;
  }

  return (
    <div className="mx-auto flex max-h-10 w-full max-w-[72ch] flex-col justify-end overflow-hidden text-center text-sm leading-5 italic" data-testid="user-line">
      <p className="text-pretty">
        <span className="sr-only">{label}</span>
        {!saying && <ListeningDots />}
        <Words text={finals} className="text-foreground/80" />
        {finals.length > 0 && partial.length > 0 && " "}
        <Words text={partial} className="text-muted-foreground" />
      </p>
    </div>
  );
}

function Words({ text, className }: { readonly text: string; readonly className: string })
{
  const words = text.split(/\s+/u).filter((word) => word.length > 0);

  return (
    <span className={className}>
      {words.map((word, index) => (
        <Fragment key={`${index}:${word}`}>
          {/* The space sits between the words, not inside one: at the end of an inline block it would collapse and the words would run together. */}
          {index > 0 && " "}
          <span className="inline-block duration-200 animate-in fade-in-0 slide-in-from-bottom-0.5">{word}</span>
        </Fragment>
      ))}
    </span>
  );
}

function ListeningDots()
{
  return (
    <span className="inline-flex h-5 items-center gap-1" aria-hidden="true">
      {[0, 1, 2].map((index) => <span key={index} className="droppy-listen-dot size-1.5 rounded-full bg-muted-foreground/60" style={{ animationDelay: `${index * 160}ms` }} />)}
    </span>
  );
}
