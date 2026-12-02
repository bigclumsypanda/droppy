import { RefreshCw } from "lucide-react";

import { cn } from "@/Views/Lib/Cn/cn";

/**
 * The rotation runs on a wrapper, not the `<svg>`: WebKitGTK kept a stale, unrotated copy of a spinning svg painted
 * underneath it. Buttons hosting it keep full opacity (`REFRESH_BUSY_BUTTON_CLASS`) so nothing fades under the
 * animation.
 */
export function RefreshIcon({ spinning }: { readonly spinning: boolean })
{
  return (
    <span aria-hidden="true" className={cn("inline-flex size-3.5 items-center justify-center", spinning && "animate-spin")}>
      <RefreshCw className="size-3.5" />
    </span>
  );
}
