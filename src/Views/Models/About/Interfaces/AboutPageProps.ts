import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

export interface AboutPageProps
{
  readonly bridge?: NativeBridge;
  readonly appVersion?: string;
}
