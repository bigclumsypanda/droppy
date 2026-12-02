import { VOICE_CONFIG } from "./Config/VoiceConfig";
import type { OrbColors } from "./Interfaces/OrbColors";
import type { OrbFrame } from "./Interfaces/OrbFrame";

/** The flat companion, where WebGL is not available. */
export class OrbPainter
{
  /** Its text color where a token is missing. */
  static colors(element: Element): OrbColors
  {
    const style = getComputedStyle(element);
    const token = (name: string): string => style.getPropertyValue(name).trim() || style.color;

    return { core: token("--companion-core"), flow: token("--companion-flow"), listen: token("--companion-glow"), rim: token("--foreground") };
  }

  static paint(context: CanvasRenderingContext2D, size: number, frame: OrbFrame, colors: OrbColors): void
  {
    const center = size / 2;
    const radius = size * 0.34;

    context.clearRect(0, 0, size, size);
    context.save();
    OrbPainter.edge(context, center, radius, frame);
    context.clip();

    const body = context.createRadialGradient(center - radius * 0.35, center - radius * 0.4, radius * 0.1, center, center, radius * 1.1);
    body.addColorStop(0, colors.flow);
    body.addColorStop(0.55, colors.core);
    body.addColorStop(1, colors.core);
    context.fillStyle = body;
    context.fillRect(0, 0, size, size);

    context.globalCompositeOperation = "lighter";

    const lights = [colors.flow, colors.listen, colors.core];

    lights.forEach((color, index) => {
      const angle = frame.time * (0.6 + index * 0.25) + (index * Math.PI * 2) / 3;
      const distance = radius * (0.35 + 0.15 * Math.sin(frame.time * 0.8 + index));
      const x = center + Math.cos(angle) * distance;
      const y = center + Math.sin(angle * 1.1) * distance;
      const light = context.createRadialGradient(x, y, 0, x, y, radius * (0.75 + frame.glow * 0.3));
      light.addColorStop(0, color);
      light.addColorStop(1, "transparent");
      context.globalAlpha = 0.28 + frame.glow * 0.25;
      context.fillStyle = light;
      context.fillRect(0, 0, size, size);
    });

    if (frame.thinking) {
      context.globalAlpha = 0.5;
      context.strokeStyle = colors.rim;
      context.lineWidth = radius * 0.06;
      context.lineCap = "round";
      context.beginPath();
      context.arc(center, center, radius * 0.82, frame.time * 2.2, frame.time * 2.2 + Math.PI * 0.6);
      context.stroke();
    }

    context.restore();

    context.save();
    context.globalAlpha = 0.35;
    context.strokeStyle = colors.rim;
    context.lineWidth = 1;
    OrbPainter.edge(context, center, radius, frame);
    context.stroke();
    context.restore();
  }

  private static edge(context: CanvasRenderingContext2D, center: number, radius: number, frame: OrbFrame): void
  {
    context.beginPath();

    for (let index = 0; index <= VOICE_CONFIG.orbEdgePoints; index += 1) {
      const theta = (index / VOICE_CONFIG.orbEdgePoints) * Math.PI * 2;
      const wobble = Math.sin(theta * 3 + frame.time * 1.7) * 0.5 + Math.sin(theta * 5 - frame.time * 1.3) * 0.3 + Math.sin(theta * 2 + frame.time * 0.9) * 0.2;
      const r = radius * (1 + frame.ripple * wobble);
      const x = center + Math.cos(theta) * r;
      const y = center + Math.sin(theta) * r;

      if (index === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    }

    context.closePath();
  }
}
