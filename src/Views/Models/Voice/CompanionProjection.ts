import { COMPANION_CAMERA } from "./Config/CompanionCameraConfig";
import type { CompanionFigureUniforms } from "./Interfaces/CompanionFigureUniforms";
import type { CompanionFrame } from "./Interfaces/CompanionFrame";
import type { CompanionSpot } from "./Interfaces/CompanionSpot";
import type { CompanionPoint } from "./Types/CompanionPoint";

/**
 * As the shader draws it: stretched with the body, turned with the head (`headTurn`, the other way round), raised to
 * where the body stands and seen through the camera.
 */
export class CompanionProjection
{
  static spot(head: CompanionPoint, figure: CompanionFigureUniforms, frame: CompanionFrame, stand: number): CompanionSpot
  {
    const stretch = frame.stretch * figure.stretch;
    const girth = 1 / Math.sqrt(stretch);
    let [x, y, z] = [head[0] * girth, head[1] * stretch, head[2] * girth];

    // The shader turns a world direction into the head's axes by the turn, the nod and then the tilt: undone backwards.
    [x, y] = [x * Math.cos(frame.roll) - y * Math.sin(frame.roll), x * Math.sin(frame.roll) + y * Math.cos(frame.roll)];
    [y, z] = [y * Math.cos(-frame.pitch) - z * Math.sin(-frame.pitch), y * Math.sin(-frame.pitch) + z * Math.cos(-frame.pitch)];
    [x, z] = [x * Math.cos(frame.yaw) + z * Math.sin(frame.yaw), -x * Math.sin(frame.yaw) + z * Math.cos(frame.yaw)];

    const { distance, lens, body } = COMPANION_CAMERA;
    const view = figure.look[2];
    const depth = Math.max(0.1, distance - z);
    const across = x / depth / lens;
    const up = (y + stand) / depth / lens;
    const screenX = across / view;
    const screenY = (up - body * (view - 1)) / view;

    return { x: (screenX + 1) / 2, y: (1 - screenY) / 2, yaw: frame.yaw, pitch: frame.pitch, roll: frame.roll };
  }
}
