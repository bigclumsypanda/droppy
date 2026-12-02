# The companion: a file map

Where Droppy's character lives, from the stored look to the pixels. Paths are under `src/` unless they say otherwise.

## The look, as stored

| What                                 | Where                                                                                                                             |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| The look record                      | `Application/Preferences/Interfaces/CompanionLook.ts` (tint, shape, coat, eyes, sparkle, cheeks, head, face, outfit, energy)      |
| Option unions                        | `Application/Preferences/Types/Companion{Shape,Species,Coat,Tint,Eyes,Hat,Hair,Headwear,Facewear,Outfit}.ts`                      |
| Default look and the ordered lists   | `Application/Preferences/Config/SpeechPreferenceConfig.ts` (`DEFAULT_COMPANION_LOOK`, `COMPANION_DROPS`, `COMPANION_HEADWEAR`, …) |
| Animals: builds and their coats      | `Application/Preferences/Config/CompanionAnimalConfig.ts` (`COMPANION_ANIMALS`, `COMPANION_COATS`)                                |
| Matching a coat to its animal        | `Application/Preferences/Models/CompanionCoats.ts` (`species`, `of`, `worn`, `reshaped`)                                          |
| Reading a stored look (and old ones) | `Application/Preferences/Models/CompanionLookReader.ts` (a look kept with a hat and a hairstyle keeps its hat)                    |

## The wardrobe page

| What                                     | Where                                                                       |
| ---------------------------------------- | --------------------------------------------------------------------------- |
| Tabs, groups, tiles, try-on, Surprise me | `Views/Containers/Voice/CompanionLookSection.tsx`                           |
| One tile                                 | `Views/Components/Voice/CompanionOptionTile.tsx`                            |
| What a tile pictures                     | `Views/Models/Voice/CompanionTileLooks.ts`                                  |
| Tile pictures (cache, one per frame)     | `Views/Models/Voice/CompanionThumbnails.ts`, `CompanionThumbnailPainter.ts` |
| Surprise me                              | `Views/Models/Voice/CompanionLookDice.ts`, `Config/CompanionDiceConfig.ts`  |
| Words                                    | `Views/Translations/Locales/en/voice.json`, the `look` block                |

## From a look to the shader

`CompanionRenderer.setLook` → `CompanionFigure.uniforms` (which body, what is on the head, where things sit, the view's room, an animal's
build and coat) → `CompanionPrograms.use` (one compiled program per body, hat, hairstyle and outfit) → `CompanionShaderSource.fragment`
(`#define FIGURE / HAT / HAIR / OUTFIT`) → `CompanionRenderer.draw` (uniforms, one triangle).

| What                                                    | Where (`Views/Models/Voice/`)                                                             |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Builds, hat/hair/outfit fits, face-wear codes, the view | `Config/CompanionWardrobeConfig.ts`                                                       |
| Body sizes and where things are looked for on a body    | `Config/CompanionBodyConfig.ts`                                                           |
| Where things sit, measured on the body                  | `CompanionAnchors.ts` over `CompanionBodyField.ts` (the TS twin of the shader's `figure`) |
| Coat colors and markings                                | `Config/CompanionCoatConfig.ts`                                                           |
| Drop tints                                              | `Config/CompanionLookConfig.ts`                                                           |

## The shader, piece by piece (`Views/Models/Voice/Config/`)

| File                            | What it draws                                                                                     |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| `CompanionShaders.ts`           | Uniforms, the body's field, `shade` (water, fur, the face, its eyes and mouth), the ray march     |
| `CompanionBodyShaders.ts`       | `figure`: ball, soft cube, trapezoid, star, an animal's ellipsoid                                 |
| `CompanionAnimalShaders.ts`     | `animal`: ears, snouts, cheeks, paws, tails, tufts, beaks, wings (`FIGURE` 4 cat … 9 owl)         |
| `CompanionCoatShaders.ts`       | `coat`: each animal's markings (stripes, bibs, points, hoods, spots, eye patches, facial discs)   |
| `CompanionFaceShaders.ts`       | Each animal's face layout, noses, the "ω" mouth, whiskers, eyebrows, tears, heart eyes, face wear |
| `CompanionHatShaders.ts`        | Leaf, bow (and the bow tie), cap, crown                                                           |
| `CompanionWardrobeShaders.ts`   | Flower, beanie, party hat, scarf, cape, headphones; `hat`, `outfit` and `worn` dispatch           |
| `CompanionMemeHatShaders.ts`    | Top hat, fedora, derby, cowboy hat, chef's hat, propeller cap, traffic cone, tinfoil, clown wig   |
| `CompanionMemeOutfitShaders.ts` | Gold chain, tuxedo, hoodie, bandana, lei, clown ruff                                              |
| `CompanionCharacterShaders.ts`  | Tricorne, goblin ears, ogre ears; robe, lab coat, leather jacket, space suit                      |

## Keeping it fast

Building one shader program costs the GPU's compiler most of a second (0.3 s for a bare drop, about 0.9 s for
a dressed animal on a built-in Radeon), and the window's compositor waits for it. So nothing waits for one:

| What                                                     | Where                                                                                                     |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Programs built in the background                         | `Views/Models/Voice/CompanionPrograms.ts` (`KHR_parallel_shader_compile`; `use` answers null until built) |
| The companion keeps its look until the next one is built | `Views/Models/Voice/CompanionRenderer.ts` (`choose`)                                                      |
| Tile pictures: streamed, a frame budget, made ahead      | `Views/Models/Voice/CompanionThumbnails.ts` (`prewarm`), `Config/CompanionThumbnailConfig.ts`             |
| Tile pictures kept on disk between runs                  | `Views/Models/Voice/CompanionPictureStore.ts` (IndexedDB, named by the shader's source hash)              |
| Made ahead once the app is idle                          | `Views/Hooks/Voice/useWardrobePrewarm.ts` (mounted in `AppShell`)                                         |

## Feelings

| What                                       | Where                                                                                           |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| The feelings and the words read as them    | `Application/Agents/Config/PresentationToolConfig.ts` (`SAY_EMOTIONS`, `SAY_EMOTION_ALIASES`)   |
| How the `say` tool names them to the model | `Application/Agents/Tools/Presentation/PresentationToolSet.ts`                                  |
| Each feeling's face                        | `Views/Models/Voice/Config/CompanionExpressionConfig.ts` (`COMPANION_EXPRESSIONS`)              |
| The face's channels                        | `Views/Models/Voice/Interfaces/CompanionExpression.ts`, `CompanionFrame.ts`                     |
| How a face crossfades to the next          | `Views/Models/Voice/CompanionMoodBlend.ts` (durations by strength and `CompanionFeeling.apart`) |
| How a face springs to the next             | `Views/Models/Voice/CompanionFaceSpring.ts`, `CompanionFeeling.ts`, `CompanionMotion.ts`        |
| The voice's mood for each feeling          | `voice-engines/omni-voice/engine.py` (`MOODS`; `tests/Support/voice-moods.test.ts` checks it)   |

## In the user's hands

| What                                                      | Where (`Views/Models/Voice/`)                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| The state machine (hover, press, tap, carry, shake, land) | `CompanionHandling.ts`, `Types/CompanionHandlingState.ts`                       |
| Squash and wobble springs that take kicks                 | `CompanionJiggle.ts`                                                            |
| Hanging and swinging from the grip                        | `CompanionSwing.ts` (turned in `VoiceOrb`), the velocity from `overlay/drag.rs` |
| What each state and mood shows on the face                | `Config/CompanionHandlingConfig.ts`, `CompanionTouchFaces.ts`                   |
| Laid over the feeling and pose                            | `CompanionMotion.ts` (`CompanionInput.touch`)                                   |

## Tests

`tests/Views/Models/Voice/`: `CompanionFigure`, `CompanionAnchors`, `CompanionShaderSource` (preprocesses every program), `CompanionPrograms`,
`CompanionThumbnails` (programs per tab), `CompanionLookDice`, `CompanionMotion`; `tests/Application/Preferences/Models/SpeechPreferenceReader.test.ts`
(stored looks, the old hat-and-hair ones).

## Looking at it

The quickest way to see looks and feelings is a temporary page on the running Vite server: a `CompanionRenderer` on a hidden canvas, a
`CompanionFrame` built from `COMPANION_EXPRESSIONS` per feeling, each frame copied to a 2D canvas in a grid, opened in a browser. Delete it
before running the gates (ESLint refuses files outside the project).
