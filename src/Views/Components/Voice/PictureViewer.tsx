import { useTranslation } from "react-i18next";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/Views/Components/Ui/dialog";
import { DrawingFrame, PictureFrame } from "@/Views/Components/Voice/PictureFrame";
import type { ViewedPicture } from "@/Views/Models/Voice/Types/ViewedPicture";

export function PictureViewer({ picture, label, open, onOpenChange, whiteboardFrame }: {
  readonly picture: ViewedPicture;
  readonly label: string | null;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly whiteboardFrame: (html: string) => Promise<string>;
})
{
  const { t } = useTranslation("voice");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88vh] w-[92vw] max-w-[92vw] flex-col gap-3 p-4 sm:max-w-[92vw]">
        <DialogTitle className={label === null ? "sr-only" : "pr-8 text-center text-sm font-medium"}>{label ?? t("whiteboard.picture")}</DialogTitle>
        <DialogDescription className="sr-only">{t("whiteboard.pictureEnlarged")}</DialogDescription>
        {picture.kind === "picture" && <PictureFrame url={picture.url} query={picture.query} fit="contain" alt={label ?? ""} whiteboardFrame={whiteboardFrame} className="min-h-0 flex-1 rounded-md" />}
        {picture.kind === "drawing" && <DrawingFrame svg={picture.svg} fit="contain" whiteboardFrame={whiteboardFrame} className="min-h-0 flex-1 rounded-md" />}
      </DialogContent>
    </Dialog>
  );
}
