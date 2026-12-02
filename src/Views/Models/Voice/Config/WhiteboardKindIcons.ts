import { Clapperboard, ClipboardList, FileText, Image, LayoutTemplate, ListChecks, type LucideIcon, MousePointerClick, PenTool, Volume2 } from "lucide-react";

import type { WhiteboardItem } from "../Types/WhiteboardItem";

export const WHITEBOARD_KIND_ICONS: Readonly<Record<WhiteboardItem["kind"], LucideIcon>> = {
  svg: PenTool,
  html: LayoutTemplate,
  markdown: FileText,
  choices: ListChecks,
  form: ClipboardList,
  image: Image,
  media: Clapperboard,
  pronunciation: Volume2,
  action: MousePointerClick,
};
