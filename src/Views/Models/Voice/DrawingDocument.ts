/**
 * On white paper (models draw in black by default), or on the drawing's own ground when it paints one over all of it.
 * Shown in a frame of its own, so nothing in it reaches the app.
 */
export class DrawingDocument
{
  /** A color the paper may take: a hex code, a color function or a named color, nothing that could close the style. */
  private static readonly COLOR = /^(?:#[0-9a-f]{3,8}|(?:rgb|hsl)a?\([0-9.,%\s/a-z]{1,60}\)|[a-z]{3,24})$/iu;
  private static readonly NO_COLOR = new Set(["none", "transparent", "currentcolor", "inherit", "initial", "unset"]);
  /** What may stand between `<svg>` and its first shape without hiding the ground: comments, a title, a description, definitions. */
  private static readonly BEFORE_GROUND = /^\s*(?:(?:<!--[\s\S]*?-->|<title\b[\s\S]*?<\/title>|<desc\b[\s\S]*?<\/desc>|<defs\b[\s\S]*?<\/defs>|<style\b[\s\S]*?<\/style>)\s*)*<rect\b([^>]*)>/iu;

  static of(svg: string, fit: "contain" | "cover" = "contain", place: "center" | "top" = "center"): string
  {
    const padding = fit === "contain" ? 12 : 0;
    const size = fit === "contain" ? "max-width:100%;max-height:100%;height:auto" : "width:100%;height:100%";
    const paper = DrawingDocument.paper(svg) ?? "white";
    const align = place === "top" && fit === "contain" ? "start center" : "center";

    return `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:${paper};color:black}body{display:grid;place-items:${align};padding:${padding}px;box-sizing:border-box;overflow:hidden}svg{${size}}</style></head><body>${svg}</body></html>`;
  }

  /** Its first shape when that is a rect over all of its viewBox; none otherwise. */
  static paper(svg: string): string | null
  {
    const root = /<svg\b([^>]*)>/iu.exec(svg);

    if (root === null) {
      return null;
    }

    const ground = DrawingDocument.BEFORE_GROUND.exec(svg.slice(root.index + root[0].length));

    if (ground === null) {
      return null;
    }

    const box = (DrawingDocument.attribute(root[1] ?? "", "viewBox") ?? "").split(/[\s,]+/u).map(Number.parseFloat);
    const [left = 0, top = 0, width = Number.NaN, height = Number.NaN] = box;
    const rect = ground[1] ?? "";

    const covers = (name: string, whole: number): boolean => {
      const value = DrawingDocument.attribute(rect, name);

      return value === "100%" || (value !== null && Number.isFinite(whole) && Number.parseFloat(value) >= whole);
    };

    const from = (name: string, edge: number): boolean => Number.parseFloat(DrawingDocument.attribute(rect, name) ?? "0") <= edge;

    if (!covers("width", width) || !covers("height", height) || !from("x", left) || !from("y", top)) {
      return null;
    }

    const style = /(?:^|;)\s*fill\s*:\s*([^;]+)/iu.exec(DrawingDocument.attribute(rect, "style") ?? "")?.[1];
    const fill = (style ?? DrawingDocument.attribute(rect, "fill") ?? "").trim();

    return DrawingDocument.COLOR.test(fill) && !DrawingDocument.NO_COLOR.has(fill.toLowerCase()) ? fill : null;
  }

  private static attribute(attributes: string, name: string): string | null
  {
    return new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "iu").exec(attributes)?.slice(1).find((value) => value !== undefined)?.trim() ?? null;
  }
}
