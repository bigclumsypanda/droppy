# Droppy site: design system

The site is Droppy presenting itself in the app's own grammar: its lines are `say` captions in its pixel bubble, what words can't carry goes on a whiteboard, and the live companion (the app's shader, imported from `../src`) is on every page.

## Color (Iris, dark; `src/styles/base.css`)

| Token                         | Value                     | Role                                                        |
| ----------------------------- | ------------------------- | ----------------------------------------------------------- |
| `--ground`                    | oklch(0.165 0.012 286)    | Page. Leans violet, never takes it.                         |
| `--ground-deep`               | oklch(0.135 0.01 286)     | Portrait, code blocks                                       |
| `--panel`, `--raised`         | oklch(0.21 / 0.245 …)     | Night panels, chips                                         |
| `--ink`, `--ink-2`, `--ink-3` | oklch(0.97 / 0.76 / 0.62) | Text, secondary, notes                                      |
| `--accent`                    | oklch(0.74 0.15 286)      | The one accent: primary buttons, selection, focus, switches |
| `--voice`                     | oklch(0.7 0.16 286)       | Words still arriving, the bubble's offset shadow, the glow  |
| `--paper`                     | white                     | Whiteboards and Droppy's bubble                             |
| `--companion-core/flow/glow`  | Iris's companion lights   | Read by the shader only                                     |

## Type

Onest Variable for every voice (display 650, tracking -0.035em on large heads; body 420 at 1.0625rem/1.6). JetBrains Mono only in Droppy's bubble (as the app's pixel bubble), tool calls, keys and code. Sentence case everywhere.

## Shape and material

Radius 4px (`--radius`), 8px on large panels. Glass only on what floats: the nav and the launcher bar. Droppy's bubble (`.said`): white, a 3px ink edge drawn with box-shadows, a violet 4px offset drop-shadow and the app's pixel tail (`tail-right` leans toward the floating companion, `tail-left` toward a portrait on the left).

## Motion

One authored moment: the hero's companion flies to its place in the right margin, at eye level, as the hero scrolls away, and narrates the chapters. Words arrive blurred and violet, then settle (`.word`, timed by the app's `WordTimeline`). Drawings draw, then their parts land (`draw`, `land`). Easing: `--ease-out` cubic-bezier(0.23, 1, 0.32, 1), `--ease-in-out` cubic-bezier(0.77, 0, 0.175, 1). Under reduced motion every element shows its final state and the companion stands still.

## Components

`.said` (bubble), `.button.primary/.quiet/.small`, `.choices` + `.choice` (the app's ChoiceGroup: every option in sight), `input[role=switch]`, `.board` (whiteboard), `.panel`, `.droppy` (live companion with a poster until its shader is built), `.app-shot` (real app screenshots).
