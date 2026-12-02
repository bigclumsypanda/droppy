# Localization conventions

This document is the ONE localization path for every UI task. Do not invent
your own translation loading, key layouts or persistence in feature code.

## Namespaces

Resources live per language in `src/Views/Translations/Locales/en/<namespace>.json`.
English is currently the only shipped language; adding a locale means adding
a directory mirroring `en/` and exporting it from `Locales/index.ts`.
Namespaces are organized by product surface/domain:

| Namespace    | Content                                                                   |
| ------------ | ------------------------------------------------------------------------- |
| `app`        | Application shell: name, navigation, shell labels (default namespace)     |
| `common`     | Shared strings reused across surfaces: generic actions, plural references |
| `startup`    | Startup gate states                                                       |
| `error`      | Global error boundary                                                     |
| `settings`   | Settings surface: appearance, AI providers/models/form errors             |
| `home`       | Home screen (search, recents, projects, new-document dialog notices)      |
| `project`    | Project screen, project settings, Project Information assistant           |
| `editor`     | Editor surface: toolbar, panels, inspector, export dialog, chat           |
| `onboarding` | First-run setup: its steps, the voice step, actions, run it again         |
| `chat`       | (future) standalone chat surface                                          |

Chat strings currently live under `editor:chat.*`; a dedicated `chat`
namespace only lands with a standalone chat surface.

Adding a namespace = add the same file to `en/` (and to every future locale
directory), export it from the language `index.ts` file(s), and run the
coverage test.

## Key style and resolution

- `defaultNS` is `app`; unprefixed keys resolve there (`t("name")`).
- For every other namespace use the explicit prefix: `t("settings:title")`,
  `t("editor:files.summary", { count: n, size, max })`.
- Nest keys by sub-surface (`settings:theme.options.system`), never invent
  flat camelCase blobs.

## Interpolation

Use `{{variable}}` interpolation and plural-aware phrasing. Never build
sentences by string concatenation — word order and agreement break in other
locales as soon as they are added.

```ts
t("app:shell.version", { version: "0.1.0" }); // "Version 0.1.0"
```

## Pluralization

Use i18next suffix rules. English needs `_one`/`_other` (future locales add
their own CLDR categories). The reference keys live in the `common`
namespace:

```ts
t("editor:files.summary", { count: 1, size: "1 MB", max: "16 MB" }); // "1 file · 1 MB of 16 MB"
t("editor:files.summary", { count: 2, size: "3 MB", max: "16 MB" }); // "2 files · 3 MB of 16 MB"
```

Always pass `count` to the key with suffix forms; never format numbers into
strings yourself.

## Date and time

i18next does not format dates. Use `DateTimeFormatter`
(`formatDate`, `formatTime`, `formatDateTime`) with the current language and
pass the result into interpolation:

```ts
t("editor:meta.modifiedAt", { when: DateTimeFormatter.formatDate(document.modifiedAt, language) });
```

## Shortcut labels

Never hard-code "Ctrl"/"⌘" in translated strings. Use
`ShortcutFormatter`:

```tsx
<span>
  {t("editor:actions.save")} <kbd>{ShortcutFormatter.label("S")}</kbd>
</span>
```

## Terminology glossary

Keep product terminology consistent. These are the canonical English terms;
new UI must reuse them instead of inventing synonyms.

| English             | Notes                                                                |
| ------------------- | -------------------------------------------------------------------- |
| Droppy              | The app, and its animated companion character                        |
| Companion           | Droppy as the character on the voice view and the floating window    |
| Whiteboard          | What the agent puts on screen with `show_*`, under the chat          |
| Project             | Directory-backed workspace: its files, chats, skills and MCP servers |
| Project Information | Project metadata/context text                                        |
| Provider            | AI provider profile                                                  |
| Model               | AI model                                                             |
| Attachment          | Reference image or file in chat                                      |
| Inspector           | The chat's right-hand panel                                          |
| Undo / Redo         | Reverse or repeat the last change to a project's files               |

## Error localization at the boundary

Domain/provider/native code returns **stable codes and data**, never
English-only sentences meant for the user. The UI boundary maps each code to a
localized string (see the error codes in `src/Application/Errors`).
Raw provider/OS detail may stay technical and is surfaced through the
redacted diagnostics area or the console; visible explanations are always
localized.

User-created names — projects, files, chats, provider profile names, model
IDs — are data and are **never translated**. Chat tool activity
labels are composed from the stable tool name (`editor:chat.tools.<name>`)
plus structured object names (`affectedIds`), so tool verbs never mix with
untouched object names.

## Missing keys and dev behavior

- A key missing from all locales renders the key string (never empty). Dev
  and test builds enable `appendNamespaceToMissingKey` so the rendered
  fallback is the full `namespace:key` string, and install `missingKeyHandler`
  (with `saveMissing` enabled, because i18next only invokes the handler in
  that mode) which logs `[droppy:i18n] missing translation key ...`.
- Production keeps `saveMissing` off and never generates keys at runtime; the
  test suite fails any test that renders a key the `en` resources lack
  (`tests/Support/MissingTranslationGuard.ts`), so internal key ids cannot
  reach production silently.

## First startup and switching

- First startup: `LanguageDetector.detectInitial(navigator.language)` resolves
  the initial locale; the result is used only until the user makes an explicit
  choice.
- Explicit choices persist through `PreferencesService` (`locale`); on the
  next start `InitialPreferencesLoader.load` restores them before first render.
- `I18nInitializer.apply()` switches the singleton and mirrors `document.lang`.
