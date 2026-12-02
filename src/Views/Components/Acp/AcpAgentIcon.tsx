import { Bot } from "lucide-react";

import { cn } from "@/Views/Lib/Cn/cn";

/**
 * Drawn as a mask in the text's color (registry icons are one color, `currentColor`). The mask goes through the
 * CSSOM, which the release CSP allows.
 */
export function AcpAgentIcon({ icon, className }: { readonly icon: string | null; readonly className?: string })
{
  if (icon === null) {
    return <Bot aria-hidden="true" className={cn("size-4 shrink-0", className)} />;
  }

  const mask = `url("${icon}") center / contain no-repeat`;

  return <span aria-hidden="true" className={cn("size-4 shrink-0 bg-current", className)} style={{ mask, WebkitMask: mask }} />;
}
