import { FILES_TILE_SIZE } from "@/Application/Preferences/Config/FilesPagePreferenceConfig";

/** The largest tile on a 2× screen; larger pictures get a smaller copy. */
export const FILE_TILE_PICTURE_MAX_SIDE = FILES_TILE_SIZE.max * 2;

/** Canvases rasterize an SVG at least this long, in pixels, so it stays sharp when scaled up. */
export const SVG_PICTURE_LONG_SIDE = 2048;
