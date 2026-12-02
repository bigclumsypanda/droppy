import { COMPANION_HAIR } from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { CompanionCoats } from "@/Application/Preferences/Models/CompanionCoats";
import { CompanionHairstyles } from "@/Application/Preferences/Models/CompanionHairstyles";
import type { CompanionHair } from "@/Application/Preferences/Types/CompanionHair";
import type { CompanionHat } from "@/Application/Preferences/Types/CompanionHat";

import { CompanionAnchors } from "./CompanionAnchors";
import { COMPANION_COAT_COLORS } from "./Config/CompanionCoatConfig";
import { COMPANION_PAINTS } from "./Config/CompanionLookConfig";
import {
  COMPANION_BEANIE_OVER,
  COMPANION_BUILDS,
  COMPANION_EYE_CODES,
  COMPANION_FACEWEAR_CODES,
  COMPANION_HAIR_FITS,
  COMPANION_HAT_FITS,
  COMPANION_OUTFIT_FITS,
  COMPANION_VIEW,
} from "./Config/CompanionWardrobeConfig";
import type { CompanionFigureUniforms } from "./Interfaces/CompanionFigureUniforms";
import type { CompanionBuild } from "./Interfaces/CompanionWardrobeFit";

export class CompanionFigure
{
  /** One of them is nothing; a hairstyle this body does not wear is nothing too. */
  static head(look: Pick<CompanionLook, "head" | "shape">): { readonly hat: CompanionHat; readonly hair: CompanionHair }
  {
    if (COMPANION_HAIR.some((style) => style === look.head)) {
      return { hat: "none", hair: CompanionHairstyles.of(look.shape).find((style) => style === look.head) ?? "none" };
    }

    return { hat: look.head as CompanionHat, hair: "none" };
  }

  static uniforms(look: CompanionLook): CompanionFigureUniforms
  {
    const build = COMPANION_BUILDS[look.shape];
    const anchors = CompanionAnchors.of(look.shape);
    const { hat: hatName, hair: hairName } = CompanionFigure.head(look);
    const hat = COMPANION_HAT_FITS[hatName];
    const hair = COMPANION_HAIR_FITS[hairName];
    const outfit = COMPANION_OUTFIT_FITS[look.outfit];
    const coat = CompanionCoats.worn(look);
    const drop = coat === null || build.blob === null || build.breed === null;

    return {
      parts: { body: build.body, hat: hat.code, hair: hair.code, outfit: outfit.code },
      look: [hat.code, look.sparkle ? 1 : 0, CompanionFigure.room(look), drop && look.tint !== "theme" ? 1 : 0],
      shape: [build.tip ? 1 : 0, hair.code, CompanionFigure.lift(look), COMPANION_EYE_CODES[look.eyes]],
      wear: [outfit.code, COMPANION_FACEWEAR_CODES[look.face], 0, drop ? (COMPANION_PAINTS[look.tint] ?? 0) : 0],
      fit: [anchors.top, anchors.split, anchors.broad ? 1 : 0, anchors.face],
      places: {
        u_crown: [0, anchors.crown, 0],
        u_tuft: anchors.tuft,
        u_neck: [anchors.neck, anchors.bottom, 0],
        u_temple: anchors.temple.at,
        u_templeOut: anchors.temple.out,
        u_tie: anchors.tie.at,
        u_tieOut: anchors.tie.out,
        u_cup: anchors.cup.at,
        u_cupOut: anchors.cup.out,
        u_end: anchors.end.at,
        u_endOut: anchors.end.out,
        u_clasp: anchors.clasp.at,
        u_bangs: anchors.bangs.at,
        u_bangsSide: anchors.bangsSide.at,
        u_tail: anchors.tail.at,
      },
      animal: drop ? null : { blob: build.blob, breed: build.breed, coat: COMPANION_COAT_COLORS[coat] },
      stretch: build.stretch,
      bottom: anchors.bottom,
      floor: CompanionFigure.stand(build).floor,
      sinks: anchors.sinks,
      wobble: build.wobble,
    };
  }

  private static lift(look: CompanionLook): number
  {
    const { seat, hides } = COMPANION_HAT_FITS[CompanionFigure.head(look).hat];

    if (seat === null) {
      return 0;
    }

    const rested = CompanionAnchors.seat(look.shape, seat);

    // A hat with a crown rests on its rim, but not lower than hides the top of the head under it.
    return hides === null ? rested : Math.max(rested, CompanionAnchors.of(look.shape).top - hides);
  }

  /** 1, or more for what reaches higher or wider. */
  private static room(look: CompanionLook): number
  {
    const build = COMPANION_BUILDS[look.shape];
    const anchors = CompanionAnchors.of(look.shape);
    const head = CompanionFigure.head(look);
    const hat = COMPANION_HAT_FITS[head.hat];
    const hair = COMPANION_HAIR_FITS[head.hair];
    const { body, sides } = COMPANION_VIEW;
    const { headroom, floor } = CompanionFigure.stand(build);
    const hatTop = head.hat === "beanie" ? anchors.top + COMPANION_BEANIE_OVER : hat.top + CompanionFigure.lift(look);
    const hairTop = anchors.top + (build.tip ? hair.overTip : hair.over);
    // Heights are measured from the body's middle, which stands `bottom` (stretched) over the floor; the view's from a round body's.
    const highest = Math.max(anchors.top + build.crest, hat.top === 0 && head.hat !== "beanie" ? 0 : hatTop, hairTop);
    const top = highest * build.stretch - anchors.bottom * build.stretch - 1 + headroom + floor;
    const reach = anchors.side + Math.max(build.aside, COMPANION_OUTFIT_FITS[look.outfit].aside, hat.aside);
    const aside = Math.max(reach, hair.aside === 0 ? 0 : anchors.tail.at[0] + hair.aside) / Math.sqrt(build.stretch);

    // The view's upper edge is (1 + body) * room - body above the floor line, in units where the body's radius is `body`.
    return Math.max(1, (body * top + body) / (1 + body), (aside * body) / sides);
  }

  private static stand(build: CompanionBuild): { readonly headroom: number; readonly floor: number }
  {
    if (build.corners) {
      return COMPANION_VIEW.cornered;
    }

    return build.tip || build.crest > 0.2 ? COMPANION_VIEW.tipped : COMPANION_VIEW;
  }
}
