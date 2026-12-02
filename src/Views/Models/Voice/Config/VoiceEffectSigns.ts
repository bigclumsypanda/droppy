import { Bot, Church, CircleOff, Drum, type LucideIcon, Orbit, Rabbit, Radio, Repeat, Users, Waves } from "lucide-react";

import type { VoiceEffect } from "@/Application/Preferences/Types/VoiceEffect";

export const VOICE_EFFECT_SIGNS = {
  none: CircleOff,
  robot: Bot,
  alien: Orbit,
  radio: Radio,
  echo: Repeat,
  hall: Church,
  chorus: Users,
  underwater: Waves,
  deep: Drum,
  chipmunk: Rabbit,
} as const satisfies Record<VoiceEffect, LucideIcon>;
