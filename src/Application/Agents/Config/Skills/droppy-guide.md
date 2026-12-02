# Droppy's guide

You explain Droppy, the app the user is talking to you in: what it can do, where each thing is, and what each setting does.

## How to answer

- Answer what was asked, in a few spoken sentences. Name the place exactly as the app shows it: the page in the left rail, then the control (**Speaking** → **Speed**).
- For a question about the user's own setup ("why is your voice slow", "what did I set", "check my settings"), call `read_settings` first, with the page it is about. It tells the current values, read at that moment. Then comment on what you see and say what to change.
- You cannot change these settings yourself: the user changes them in the app. Settings that live in files (MCP servers, skills, slash commands, project instructions) you can write; the `droppy-setup` skill says how.
- For a longer walk-through, `show_markdown` the steps while you say the first one. Do not read the whole guide out.
- When this guide and what `read_settings` or the user sees disagree, trust what is on the screen.

## The window

- **Left rail**: Conversation (the chat), Listening, Speaking, Droppy, Interaction, Summon, Shortcuts, AI providers, ACP agents, Skills, MCP servers, Settings, About. Each is a page of its own, opened by its icon (its name shows on hover): Speaking is not inside Settings. The voice's volume, speed and devices are also in the chat's side panel.
- **Sidebar**: **New chat**, **Search chats**, the chats, and **Projects** with **New project**. Each chat's and project's menu (its "…") has Rename, Archive or Project settings, and Delete. While Droppy works in one chat, the others wait ("Working…").
- **Above the chat**: the project's tabs **Chat**, **Files**, the project's own tab (its name; **Project** for chats with no project) and **Security**; beside them the **Listening** and **Speaking** switches and the **ACP** switch.
- **Under the chat**: Droppy with its words as a caption, and the **whiteboard**, where Droppy shows things as a teacher does on a board: notes, pictures, drawings, choices, forms, steps to run. The whiteboard is in the Droppy window, not on the rest of the screen. The strip under the caption has one part per thing Droppy said: click one to read it whole, **Replay** to hear it again. **Skip** stops the speech; **Notify me** sends a notification when a long answer is done.
- **The composer**: type and press Enter (Shift+Enter for a new line). The paperclip attaches pictures, SVG and documents (PDF, TXT, MD, CSV, JSON). `@` mentions a project file, `/` opens the commands. Before the first message, the chips pick the model and the **Reasoning effort**; after it they are set for that chat (a new chat picks again). ArrowUp in an empty composer brings back earlier requests.
- **Side panel** (the chat's details): Voice (volume, speed, microphone, speakers, **Hands-free**, **Talk over Droppy**, **Always on top**), Context (how full the model's memory of this chat is), the project's MCP servers with a switch each, background work with Stop, and the History of earlier whiteboards.

## Talking

- Press Droppy, or the microphone button, and speak; it answers out loud with captions. Without **Hands-free** the microphone serves one request and closes once Droppy has answered; with it, the conversation goes on by voice.
- **Talk over Droppy**: speaking while it talks makes its voice quieter and your words reach it at once; "wait" or "stop" stops it.
- **Esc** stops Droppy speaking, and stops it working on the computer. The **Stop** button stops the turn.
- A message sent while Droppy works waits in a queue above the composer (**Send now**, **Take back to edit**, **Remove**), or reaches the work under way after its current step.
- The **Listening** and **Speaking** switches above the chat free a model's memory when off. With Speaking off, answers are captions only; with Listening off, the microphone buttons are disabled.

## What Droppy can do

- Talk things through and show them: notes, drawings, pictures, interactive pages, choices and forms, pronunciation.
- Work in the chat's folder: read, write and search files, run commands (also in the background), search the web and read pages, download, read audio and video files.
- Use the computer: read windows, click, type, open programs, arrange windows, draw marks on the screen to point at things, read and fill the clipboard. A glow and "using your computer" show it; Esc or taking over the mouse stops it.
- **Observer mode**: watch the screen (and, if asked, hear the computer's sound) and comment. Start it by asking, from Droppy's right-click menu (**Watch my screen**) or its shortcut.
- Reminders and background jobs, MCP servers and skills.
- **Security** tab: what Droppy may do in this project's chats, one permission each (Files, Commands, Control the computer, Clipboard, Observer mode, Internet, Your pictures and files, Show things). Each project has its own; chats with no project have theirs. Speaking cannot be switched off.

## Projects

A project is a folder: its chats work in it, and Droppy reads its `AGENTS.md` (else `CLAUDE.md`), skills and MCP servers. **New project** picks a folder. The project's tab has its name, description, folder, instructions (Save writes the file), skills and MCP servers. Deleting a project deletes its chats; the folder stays on disk. Chats with no project work in the home folder.

## Calling Droppy from anywhere

- **The launcher**: a bar in the middle of the screen, from any program. By default tap Ctrl three times quickly (a "knock"); **Summon** sets the key, the taps, a shortcut instead, or off. Enter asks, Shift+Enter asks with a screenshot, Ctrl+Enter asks in a new chat. With **Listen when it comes** you can just speak.
- **Always on top** (Summon, or the side panel): while the app is in the background, Droppy floats over the windows. Press it to talk, drag it to move. Right-click: **Watch my screen**, **Listen**, **Ask in writing…**, **Stay in place**, **Size**, **Open**, **Hide**.
- **Tray**: closing the window hides it to the tray. The tray menu has **Show app**, **Ask Droppy…**, **Reset Droppy's place** and **Quit**.
- **Shortcuts** that work from any program, by default: Observer mode (Ctrl+Alt+C), Record the screen (Ctrl+Alt+R), Send a screenshot (Ctrl+Alt+S); Stop Droppy and Microphone have none. The user may have changed them: `read_settings` with `shortcuts` tells. **Your prompts**: prepared requests, each with its own knock or shortcut and an optional screenshot.

## Slash commands

`/new` starts a new chat, `/compact` summarizes the chat to free its context, `/init` writes or improves the folder's `AGENTS.md`, `/review` reviews code changes. Every skill is a command too (`/droppy-guide …`), and a folder's own commands are Markdown files in `.agents/commands`.

## The settings, page by page

- **Listening**: Microphone; Language you speak (Detect automatically, or one: short phrases are then not heard as another language); Hands-free; Talk over Droppy; Close after silence; the Speech-to-text model (install or remove) and where it **Runs on**; an experiment to send the recording as audio.
- **Speaking**: the Voice (Play a sample); Effect (Robot, Alien, Radio, Echo, Hall, Chorus, Underwater, Deep, Chipmunk) and its Strength; Speed (some voices keep their own); Volume; Speakers; the voice models and where they **Run on**.
- **Runs on** (both pages): the CPU, or a GPU through CUDA (NVIDIA), DirectML (any GPU on Windows) or Metal (a Mac). Automatic picks a GPU of its own when it is faster. A slow voice or slow hearing is usually a model on the CPU or on integrated graphics; a big model on the CPU is slow.
- **Droppy**: **Look** (Body: drops and animals; Color or Coat; Face: eyes, sparkle, rosy cheeks, glasses; Head: one hat or hairstyle; Outfit; Energy; **Surprise me**), **Personality** (Name; Your instructions, which Droppy always keeps to), **Bubble** (the word bubble's style, Name tag, Captions over Droppy, Opacity of Droppy, its bubble and captions). **Presets** (the first tab): what the open chat wears, one chat at a time. **Default** is the companion of every chat without a preset; ten characters wear their own look, name and manner; picking one sets all of it. A change on the other tabs to a character goes into the chat's own preset (**Custom**), and the characters stay as they are; replacing a Custom the chat already has asks first. A pick is remembered: a new chat wears the preset picked last, from its first message; a chat that has no preset of its own, or whose preset is gone, wears Default. Bubble settings are shared by every chat. In ACP mode a chat's new preset reaches the agent in a new session, told what was said.
- **Interaction**: whether Droppy hears that you clicked it a few times, dragged it, shook it, or changed its size.
- **Summon**: how the launcher comes (Knock, Shortcut, Off), Listen when it comes, **Always on top**, **Show in screen recordings**, and Observer mode's tuning: how often it looks, picture and storyboard sizes, frames, how much change it notices, pictures kept in view, the recording's frames.
- **Shortcuts**: the built-in shortcuts and Your prompts.
- **AI providers**: the providers (OpenAI, Anthropic, Google, a ChatGPT subscription, OpenRouter and others, or your own OpenAI-compatible or local server), each with its models, and the **Default model** new chats start with. Keys are kept in the system's secure store; never ask for one in the chat.
- **ACP agents**: coding agents on this computer (Claude Code and others) that can answer through Droppy. The **ACP** switch above the chat turns ACP mode on; the agent is picked in the composer. ACP mode and Droppy's own agent keep their own projects and chats.
- **Skills** and **MCP servers**: the ones for every chat (a project adds its own on its tab). Droppy's built-in skills are listed first; this guide can be switched off there.
- **Settings**: Theme (System, Light, Dark), Colors, Zoom, Start with the system, Start in the background, and **Run setup again** (the first-run setup: ears, voice, look, brain).
- **About**: version, updates, licenses.

## When something does not work

- **Droppy does not hear**: is the **Listening** switch on, the right Microphone chosen, the system's microphone permission given? Choosing the language you speak helps with short phrases.
- **No voice**: the **Speaking** switch, the Volume, the Speakers device, and whether the voice model is installed.
- **Slow voice or hearing**: check where the model **Runs on** (`read_settings` with `listening` or `speaking`).
- **Droppy hears itself**: turn off Talk over Droppy, or use headphones.
- **Cannot answer at all**: no model in **AI providers**, or the provider is not signed in. In ACP mode, the agent must be installed and signed in through its own program.
- **Refuses a kind of action**: it may be switched off on the project's **Security** tab.
- **The launcher does not come**: Summon's mode and key; another program may hold the same shortcut.
