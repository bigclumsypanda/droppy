# Bundled typefaces

The faces Droppy ships for drawings: the agent's SVGs on the stage and SVG
files rendered to PNG. The page registers them through `BundledFontFaces`,
and `BundledFontBytes` hands the same files to `resvg`, so a drawing on the
screen and its picture resolve identical outlines.

Every family is under the **SIL Open Font License 1.1**, whose full text is in
`licenses/`, one file per family, as required for redistribution.

| Family           | Category | Weights  | Upstream                               |
| ---------------- | -------- | -------- | -------------------------------------- |
| Inter            | sans     | 400, 700 | `google/fonts` → `ofl/inter`           |
| Montserrat       | sans     | 400, 700 | `google/fonts` → `ofl/montserrat`      |
| Nunito           | sans     | 400, 700 | `google/fonts` → `ofl/nunito`          |
| Playfair Display | serif    | 400, 700 | `google/fonts` → `ofl/playfairdisplay` |
| PT Serif         | serif    | 400, 700 | `google/fonts` → `ofl/ptserif`         |
| Lora             | serif    | 400, 700 | `google/fonts` → `ofl/lora`            |
| Oswald           | display  | 400, 700 | `google/fonts` → `ofl/oswald`          |
| Comfortaa        | display  | 400, 700 | `google/fonts` → `ofl/comfortaa`       |
| JetBrains Mono   | mono     | 400, 700 | `google/fonts` → `ofl/jetbrainsmono`   |
| Caveat           | script   | 400, 700 | `google/fonts` → `ofl/caveat`          |
| Marck Script     | script   | 400      | `google/fonts` → `ofl/marckscript`     |

## How these files were produced

Upstream ships most of these as variable fonts. `resvg` renders the default
instance of a variable font, so a `font-weight: 700` request against one would
export at the wrong weight — the files here are therefore **static instances**,
two per family:

1. download the upstream `.ttf` from `https://raw.githubusercontent.com/google/fonts/main/ofl/<family>/`;
2. pin `wght` to 400 and to 700 with `fontTools.varLib.instancer.instantiateVariableFont`
   (PT Serif already ships static Regular and Bold, so it is only subset);
3. subset to Latin + Cyrillic + typographic punctuation with `fontTools.subset`,
   which keeps the ten families at about 2 MB;
4. rewrite the name table so each file declares one unambiguous face
   (`family` = the plain family name, `subfamily` = Regular or Bold) and set
   `OS/2.usWeightClass`, `OS/2.fsSelection` and `head.macStyle` to match.

Step 4 matters: an instanced variable font keeps the upstream family name of
its lightest instance ("Montserrat Thin"), and `fontdb` matches
on family name, so without the rewrite `font-family: Montserrat` resolves to
nothing at export time.

## Adding a family

Drop its `.ttf` files here (Regular is required, Bold optional), its licence in `licenses/`, and add one entry
to `TEXT_FONTS` in `src/Domain/Svg/Fonts/Config/TextFonts.ts`. The `@font-face`
registration and the bytes sent to the renderer both read that array. Pick a
face that covers Cyrillic as well as Latin, and run the font tests.
