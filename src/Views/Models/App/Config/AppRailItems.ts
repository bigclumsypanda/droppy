import { AudioLines, BookMarked, Bot, Droplet, Hand, Info, Keyboard, MessageCircle, Mic, MousePointerClick, Plug, Settings, Sparkles } from "lucide-react";

import type { AppRailItem } from "@/Views/Models/App/Interfaces/AppRailItem";

import type { AppSection } from "../Types/AppSection";

export const APP_RAIL_ITEMS: readonly AppRailItem<AppSection>[] = [
  { value: "chat", labelKey: "app:rail.chat", icon: MessageCircle },
  { value: "listening", labelKey: "app:rail.listening", icon: Mic },
  { value: "speaking", labelKey: "app:rail.speaking", icon: AudioLines },
  { value: "droppy", labelKey: "app:rail.droppy", icon: Droplet },
  { value: "interaction", labelKey: "app:rail.interaction", icon: MousePointerClick },
  { value: "summon", labelKey: "app:rail.summon", icon: Hand },
  { value: "shortcuts", labelKey: "app:rail.shortcuts", icon: Keyboard },
  { value: "providers", labelKey: "app:rail.providers", icon: Sparkles, topic: "providers" },
  { value: "acp", labelKey: "app:rail.acp", icon: Bot, topic: "acp" },
  { value: "skills", labelKey: "app:rail.skills", icon: BookMarked, topic: "skills" },
  { value: "servers", labelKey: "app:rail.servers", icon: Plug, topic: "servers" },
  { value: "settings", labelKey: "app:rail.settings", icon: Settings },
  { value: "about", labelKey: "app:rail.about", icon: Info },
];
