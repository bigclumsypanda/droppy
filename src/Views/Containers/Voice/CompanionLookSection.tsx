import { Crown, Dices, Droplet, Layers, type LucideIcon, Palette, Shirt, Smile } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { SayEmotion } from "@/Application/Agents/Types/SayEmotion";
import { COMPANION_ANIMAL_SPECIES } from "@/Application/Preferences/Config/CompanionAnimalConfig";
import {
  COMPANION_DROPS,
  COMPANION_EARS,
  COMPANION_EYES,
  COMPANION_FACEWEAR,
  COMPANION_HATS,
  COMPANION_OUTFITS,
  COMPANION_SHAPES,
  COMPANION_TINTS,
  COMPANION_WIGS,
} from "@/Application/Preferences/Config/SpeechPreferenceConfig";
import type { CompanionLook } from "@/Application/Preferences/Interfaces/CompanionLook";
import { CompanionCoats } from "@/Application/Preferences/Models/CompanionCoats";
import { CompanionHairstyles } from "@/Application/Preferences/Models/CompanionHairstyles";
import type { CompanionBubble } from "@/Application/Preferences/Types/CompanionBubble";
import { Button } from "@/Views/Components/Ui/button";
import { Slider } from "@/Views/Components/Ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/Views/Components/Ui/tabs";
import { ActivityBubble } from "@/Views/Components/Voice/ActivityBubble";
import { CompanionOptionTile } from "@/Views/Components/Voice/CompanionOptionTile";
import { CompanionPortrait } from "@/Views/Components/Voice/CompanionPortrait";
import { LiveCompanionPortrait } from "@/Views/Containers/Voice/LiveCompanionPortrait";
import { useCompanionThumbnails } from "@/Views/Hooks/Voice/useCompanionThumbnails";
import { cn } from "@/Views/Lib/Cn/cn";
import { CompanionLookDice } from "@/Views/Models/Voice/CompanionLookDice";
import { CompanionPaletteReader } from "@/Views/Models/Voice/CompanionPaletteReader";
import type { CompanionStatusStore } from "@/Views/Models/Voice/CompanionStatusStore";
import { CompanionTileLooks } from "@/Views/Models/Voice/CompanionTileLooks";
import { COMPANION_DICE } from "@/Views/Models/Voice/Config/CompanionDiceConfig";
import type { CompanionPresetTiles } from "@/Views/Models/Voice/Interfaces/CompanionPresetTiles";
import type { VoiceConversation } from "@/Views/Models/Voice/VoiceConversation";

type ChoicePart = "tint" | "shape" | "coat" | "eyes" | "head" | "face" | "outfit";

const TABS = [
  { id: "body", icon: Droplet },
  { id: "color", icon: Palette },
  { id: "face", icon: Smile },
  { id: "head", icon: Crown },
  { id: "outfit", icon: Shirt },
] as const;

/** Milliseconds. */
const DELIGHT_FOR = 900;

/**
 * Milliseconds: a pointer swept along a row tries nothing on, so the preview builds no shader program for tiles only
 * passed over.
 */
const TRY_ON_AFTER = 160;

const TILE_GRID = "grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2";

/** Milliseconds. */
const BUBBLE_SAMPLE_EVERY_MS = 2600;

export function CompanionLookSection({ look, opacity = 1, bubble, bubbleOpacity, panes, presets, onChange, live }: {
  readonly look: CompanionLook;
  readonly opacity?: number;
  readonly bubble: CompanionBubble;
  readonly bubbleOpacity: number;
  readonly panes: readonly { readonly id: string; readonly label: string; readonly icon: LucideIcon; readonly content: ReactNode }[];
  /** A tab before the wardrobe's: whole companions to wear. */
  readonly presets?: CompanionPresetTiles | undefined;
  readonly onChange: (look: CompanionLook) => void;
  /** The preview is the same live companion the chat shows. */
  readonly live?: { readonly voice: VoiceConversation; readonly status: CompanionStatusStore; readonly nameTagOn: boolean } | undefined;
})
{
  const { t } = useTranslation("voice");
  const [sample, setSample] = useState(0);
  const sampleWords = [t("persona.bubbleSample"), t("activity.searching"), t("activity.clicking")];
  const painter = useCompanionThumbnails();
  const [trying, setTrying] = useState<Partial<CompanionLook> | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [palette, setPalette] = useState(() => CompanionPaletteReader.read(document.documentElement));
  const [shuffling, setShuffling] = useState(false);
  const shuffle = useRef<number | null>(null);
  const resting = useRef<number | null>(null);
  const delightedUntil = useRef(0);
  const mood = useCallback((): SayEmotion => (performance.now() < delightedUntil.current ? "excited" : "happy"), []);
  const energy = dragged ?? look.energy;

  // The theme and the color set are attributes of the document.
  useEffect(() => {
    const timer = window.setInterval(() => setSample((index) => index + 1), BUBBLE_SAMPLE_EVERY_MS);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const themeWatch = new MutationObserver(() => {
      const read = CompanionPaletteReader.read(document.documentElement);

      // Only colors that changed: a new palette draws every tile again.
      setPalette((known) => (JSON.stringify(known) === JSON.stringify(read) ? known : read));
    });

    themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-palette"] });

    return () => {
      themeWatch.disconnect();

      if (shuffle.current !== null) {
        window.clearInterval(shuffle.current);
      }

      if (resting.current !== null) {
        window.clearTimeout(resting.current);
      }
    };
  }, []);

  // Made ahead after the open tab's tiles, so switching tabs finds them drawn.
  useEffect(() => {
    painter.prewarm(CompanionTileLooks.wardrobe(look), palette);
  }, [painter, look, palette]);

  const delight = useCallback((): void => {
    delightedUntil.current = performance.now() + DELIGHT_FOR;
  }, []);

  const tryOn = (part: Partial<CompanionLook> | null): void => {
    if (resting.current !== null) {
      window.clearTimeout(resting.current);
      resting.current = null;
    }

    if (part === null) {
      setTrying(null);

      return;
    }

    resting.current = window.setTimeout(() => {
      resting.current = null;
      setTrying(part);
    }, TRY_ON_AFTER);
  };

  const keep = (next: CompanionLook): void => {
    delight();

    if (resting.current !== null) {
      window.clearTimeout(resting.current);
      resting.current = null;
    }

    setTrying(null);
    onChange(next);
  };

  /**
   * Only colors flash by on the preview before the throw is kept: every other part of a look can mean a new shader
   * program. With reduced motion it is kept at once.
   */
  const surprise = (): void => {
    const thrown = CompanionLookDice.roll(look);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      keep(thrown);

      return;
    }

    let left = COMPANION_DICE.shuffles;

    setShuffling(true);

    const timer = window.setInterval(() => {
      left -= 1;

      if (left > 0) {
        setTrying(CompanionLookDice.recolor(thrown));

        return;
      }

      window.clearInterval(timer);
      shuffle.current = null;
      setShuffling(false);
      keep(thrown);
    }, COMPANION_DICE.shuffleEvery);

    shuffle.current = timer;
  };

  /**
   * A body is chosen with the coat it would be worn in (`CompanionCoats.reshaped`), so what is kept is what its tile
   * showed.
   */
  const choices = <Part extends ChoicePart>(part: Part, options: readonly CompanionLook[Part][], names: string, heading: string) => (
    <div role="radiogroup" aria-label={heading} className={TILE_GRID}>
      {options.map((option) => {
        const chosen = part === "shape" ? CompanionCoats.reshaped(look, option as CompanionLook["shape"]) : { ...look, [part]: option };
        const change: Partial<CompanionLook> = part === "shape" ? { shape: chosen.shape, coat: chosen.coat } : { [part]: option };

        return (
          <CompanionOptionTile
            key={option}
            label={t(`look.${names}.${String(option)}`)}
            look={CompanionTileLooks.of(look, { [part]: option })}
            selected={look[part] === option}
            painter={painter}
            palette={palette}
            onPick={() => keep(chosen)}
            onTry={(on) => tryOn(on ? change : null)}
          />
        );
      })}
    </div>
  );

  const colors = (): ReactNode => {
    const coats = CompanionCoats.of(look.shape);

    if (coats.length === 0) {
      return group(t("look.groups.color"), choices("tint", COMPANION_TINTS, "tints", t("look.groups.color")));
    }

    return group(t("look.groups.coat"), choices("coat", coats, "coats", t("look.groups.coat")));
  };

  const detail = (part: "sparkle" | "cheeks") => (
    <CompanionOptionTile
      key={part}
      toggle
      label={t(`look.${part}`)}
      look={CompanionTileLooks.of(look, { [part]: true })}
      selected={look[part]}
      painter={painter}
      palette={palette}
      onPick={() => keep({ ...look, [part]: !look[part] })}
      onTry={(on) => tryOn(on ? { [part]: !look[part] } : null)}
    />
  );

  const group = (name: string, tiles: React.ReactNode, note?: string) => (
    <div className="flex flex-col gap-2">
      <h2 className="text-sm font-medium">{name}</h2>
      {tiles}
      {note !== undefined && <p className="text-xs text-muted-foreground">{note}</p>}
    </div>
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]" data-testid="companion-look">
      <div className="flex flex-col gap-4 lg:sticky lg:top-0">
        <div className="relative">
          {live === undefined && (
            <CompanionPortrait
              look={{ ...look, ...trying, energy }}
              mood={mood}
              label={t("look.preview")}
              opacity={opacity}
              held={<ActivityBubble words={sampleWords[sample % sampleWords.length] ?? null} look={bubble} opacity={bubbleOpacity} />}
            />
          )}
          {live !== undefined && (
            <LiveCompanionPortrait
              voice={live.voice}
              status={live.status}
              nameTagOn={live.nameTagOn}
              look={{ ...look, ...trying, energy }}
              restMood={mood}
              label={t("look.preview")}
              opacity={opacity}
              bubble={bubble}
              bubbleOpacity={bubbleOpacity}
              sample={sampleWords[sample % sampleWords.length] ?? null}
            />
          )}
        </div>
        <Button type="button" variant="outline" disabled={shuffling} data-testid="companion-surprise" onClick={surprise}>
          <Dices aria-hidden="true" className={cn(shuffling && "animate-spin")} />
          {t("look.surprise")}
        </Button>
        <div className="flex flex-col gap-2 rounded-xl border bg-card px-4 py-3">
          <span className="text-sm font-medium" aria-hidden="true">{t("look.energy")}</span>
          <Slider
            aria-label={t("look.energy")}
            aria-valuetext={t("look.energyValue", { percent: Math.round(energy * 100) })}
            min={0}
            max={1}
            step={0.05}
            value={[energy]}
            onValueChange={([value]) => setDragged(value ?? null)}
            onValueCommit={([value]) => {
              setDragged(null);
              keep({ ...look, energy: value ?? look.energy });
            }}
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{t("look.calm")}</span>
            <span>{t("look.bouncy")}</span>
          </div>
        </div>
      </div>
      <Tabs defaultValue="look" className="min-w-0 gap-4">
        <TabsList className="h-auto! w-fit flex-row! justify-start" data-testid="droppy-panes">
          {presets !== undefined && (
            <TabsTrigger value="presets" className="w-auto! flex-none justify-center! px-4 py-1.5" data-testid="droppy-pane-presets">
              <Layers aria-hidden="true" />
              {t("look.panes.presets")}
            </TabsTrigger>
          )}
          <TabsTrigger value="look" className="w-auto! flex-none justify-center! px-4 py-1.5" data-testid="droppy-pane-look">
            <Shirt aria-hidden="true" />
            {t("look.panes.look")}
          </TabsTrigger>
          {panes.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id} className="w-auto! flex-none justify-center! px-4 py-1.5" data-testid={`droppy-pane-${id}`}>
              <Icon aria-hidden="true" />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        {panes.map(({ id, content }) => <TabsContent key={id} value={id} className="flex min-w-0 flex-col gap-4">{content}</TabsContent>)}
        {presets !== undefined && (
          <TabsContent value="presets" className="min-w-0">
            <div className="flex min-w-0 flex-col gap-5 rounded-xl border bg-card p-4 shadow-xs" data-testid="companion-presets">
              {presets.status}
              {presets.groups.map(({ name, tiles }) => (
                <div key={name}>
                  {group(
                    name,
                    <div role="radiogroup" aria-label={name} className={TILE_GRID}>
                      {tiles.map((tile) => (
                        <CompanionOptionTile
                          key={tile.id}
                          label={tile.label}
                          {...(tile.title === undefined ? {} : { title: tile.title })}
                          look={tile.look}
                          selected={tile.selected}
                          painter={painter}
                          palette={palette}
                          onPick={() => {
                            delight();
                            tryOn(null);
                            presets.onPick(tile.id);
                          }}
                          onTry={(on) => tryOn(on ? tile.look : null)}
                        />
                      ))}
                    </div>,
                  )}
                </div>
              ))}
            </div>
          </TabsContent>
        )}
        <TabsContent value="look" className="min-w-0">
          {/* A tile tried on is taken off with its tab: the tile goes before it could say it was left. */}
          <Tabs defaultValue="body" className="min-w-0 rounded-xl border bg-card p-4 shadow-xs" onValueChange={() => tryOn(null)}>
            {/* The app's rail is a vertical tab list around every page: this list says for itself that it is a row. */}
            <TabsList className="h-auto! w-full flex-row! flex-wrap justify-start">
              {TABS.map(({ id, icon: Icon }) => (
                <TabsTrigger key={id} value={id} className="w-auto! flex-none justify-center! px-3 py-1.5" data-testid={`companion-tab-${id}`}>
                  <Icon aria-hidden="true" />
                  {t(`look.tabs.${id}`)}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="body" className="flex flex-col gap-5 pt-3">
              {group(t("look.groups.drops"), choices("shape", COMPANION_DROPS, "shapes", t("look.groups.drops")))}
              {/* Each animal has a few builds: their groups stand side by side as far as there is room. */}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(17.5rem,1fr))] gap-x-4 gap-y-5">
                {COMPANION_ANIMAL_SPECIES.map((species) => (
                  <div key={species}>
                    {group(t(`look.species.${species}`), choices("shape", COMPANION_SHAPES.filter((shape) => CompanionCoats.species(shape) === species), "shapes", t(`look.species.${species}`)))}
                  </div>
                ))}
              </div>
            </TabsContent>
            <TabsContent value="color" className="pt-3">
              {colors()}
            </TabsContent>
            <TabsContent value="face" className="flex flex-col gap-5 pt-3">
              {group(t("look.groups.eyes"), choices("eyes", COMPANION_EYES, "eyeStyles", t("look.groups.eyes")))}
              {group(t("look.groups.details"), <div className={TILE_GRID}>{detail("sparkle")}{detail("cheeks")}</div>)}
              {group(t("look.groups.facewear"), choices("face", COMPANION_FACEWEAR, "facewear", t("look.groups.facewear")))}
              {group(t("look.groups.ears"), choices("head", COMPANION_EARS, "heads", t("look.groups.ears")), t("look.earsNote"))}
            </TabsContent>
            {/* One thing on the head: a hat or a hairstyle, so choosing one takes the other off. */}
            <TabsContent value="head" className="flex flex-col gap-5 pt-3">
              {group(t("look.groups.hat"), choices("head", COMPANION_HATS, "heads", t("look.groups.hat")))}
              {group(t("look.groups.hair"), choices("head", [...CompanionHairstyles.of(look.shape), ...COMPANION_WIGS], "heads", t("look.groups.hair")))}
            </TabsContent>
            <TabsContent value="outfit" className="pt-3">{group(t("look.groups.outfit"), choices("outfit", COMPANION_OUTFITS, "outfits", t("look.groups.outfit")))}</TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>
    </div>
  );
}
