import type { ReactNode } from "react";

/** A setting that fits on one line: its name on the left, its switch or slider on the right; `hint` only on hover. */
export function SettingLine({ label, hint, value, children }: { readonly label: string; readonly hint?: string; readonly value?: string; readonly children: ReactNode })
{
  return (
    <div className="grid min-h-9 grid-cols-[minmax(8rem,12rem)_minmax(0,1fr)] items-center gap-4 text-sm">
      <span className="flex items-center justify-between gap-2" title={hint}>
        {label}
        {value !== undefined && <span className="tabular-nums text-xs text-muted-foreground">{value}</span>}
      </span>
      <div className="flex min-w-0 items-center justify-end [&>[role=switch]]:ml-auto">{children}</div>
    </div>
  );
}
