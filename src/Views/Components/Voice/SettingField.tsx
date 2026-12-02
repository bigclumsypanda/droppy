import type { ReactNode } from "react";

/** A setting whose answers are all in sight: its name above them. */
export function SettingField({ label, hint, children }: { readonly label: string; readonly hint?: string; readonly children: ReactNode })
{
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-xs font-medium text-muted-foreground" title={hint}>{label}</span>
      {children}
    </div>
  );
}
