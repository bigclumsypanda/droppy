---
name: droppy-ui-design
description: Droppy's UI design rules — load before building, changing or reviewing any visual interface (the voice chat, the whiteboard with the companion, settings panels, dialogs, empty/error states, UI copy). Says how the project's shadcn design system combines with the frontend-design and web-design-guidelines skills.
---

# Droppy UI design

Droppy is a desktop app (Tauri 2 + React) for talking with an assistant by voice and for learning in a chat. Its companion, also called Droppy, appears on the whiteboard under the chat and speaks its answers. It is a working tool people keep open for hours, so the UI is calm, dense enough to work in, and consistent across sections. It is not a marketing site.

The main surfaces are the chat with its composer and voice controls, the whiteboard under the chat where the companion is shown (`src/Views/Components/Voice`, `src/Views/Containers/Voice`), the files and projects panels, and the settings panels (voice settings, providers, about).

## Which skills to use

1. **`shadcn`**: the base for every surface. Reuse `src/Views/Components/Ui/**`, add missing pieces from the registry, custom markup last (see CLAUDE.md "UI guidelines").
2. **`frontend-design`** (Anthropic): for intent, typography, layout, writing and self-critique. **The brief is already fixed by the project's design system.** Its own rule "where the brief pins down a visual direction, follow it exactly" applies: no new palettes, typefaces, radii or shadows, and no hero sections. Keep the semantic tokens (`bg-background`, `bg-accent`, `text-muted-foreground`, …) and the existing type scale and spacing. What does apply:
   - one clear focal point per screen; quiet, disciplined surroundings; remove one accessory
   - structure that encodes information (numbering only for real sequences, such as the steps of a lesson)
   - motion only in answer to an action, short, and respecting reduced motion
   - copy written from the user's side: plain verbs, specific labels, errors that say what to do, empty states that invite the next action
   - check your own work in screenshots
3. **`web-design-guidelines`** (Vercel): run it over the files of your change before you hand UI work over, and fix what it finds.

## Project overrides of the Vercel rules

- **Copy is sentence case** ("Show labels", "New chat"), following the EN locale. Ignore "Title Case for headings/buttons". All text goes through i18n keys (`src/Views/Translations/Locales/en`), never inline strings.
- **Desktop webview, no SSR**: ignore URL-reflects-state and deep-linking, hydration rules, safe-area insets, `theme-color`, preconnect/preload, `touch-action`/tap highlight, pull-to-refresh and other mobile-only rules.
- **Keyboard first**: every action reachable by keyboard, including the microphone control. Visible `focus-visible` rings, shortcuts shown in menus or tooltips where they exist.
- **Voice states are also text**: listening, thinking and speaking are named in words (a caption or label), not only shown by the orb's motion or color.
- **Destructive actions**: confirm with shadcn `AlertDialog`, say what is lost and whether it can be undone.
- **Long lists** (chat history, files, projects) stay responsive; virtualize any list that can grow long.
- **Dark and light** themes both work; never raw hex colors.
- **Long and Cyrillic content**: messages, transcripts, file names and titles may be long and in any script. Test with long text and Cyrillic; truncate with a tooltip or wrap, never overflow.

## Verify in the running app

UI work is checked in the running window (`pnpm dev` + the `tauri-test` MCP server: `driver_session`, `webview_screenshot`, `webview_interact`), in light and dark theme, at the narrowest panel widths the layout allows. Check the whiteboard and the chat composer as well as plain panels. Component tests alone do not count.
