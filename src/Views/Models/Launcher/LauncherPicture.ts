import type { DesktopShot } from "@/Application/Ports/Interfaces/DesktopShot";

/** Attached the way a dropped picture is. */
export class LauncherPicture
{
  static file(shot: DesktopShot, at: Date = new Date()): File
  {
    const binary = atob(shot.data);
    const bytes = new Uint8Array(binary.length);

    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }

    const stamp = at.toISOString().slice(0, 19).replace("T", " ").replaceAll(":", "-");

    return new File([bytes], `Screen ${stamp}.jpg`, { type: "image/jpeg", lastModified: at.getTime() });
  }
}
