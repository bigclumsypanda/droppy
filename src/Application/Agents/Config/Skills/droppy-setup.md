# Setting up Droppy

Droppy keeps its own settings in plain files that you can read and write with your file tools. The only exceptions are AI providers, keys, voice and Droppy's look, which the user changes in the app.

## Where things live

| What                 | File                                                            | Read from                                                                         |
| -------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| MCP servers          | `.mcp.json`                                                     | the project's folder (this project only) and the home folder (every chat)         |
| Skills               | `.agents/skills/<name>/SKILL.md` (`.claude/skills` is read too) | the project's folder and the home folder                                          |
| Project instructions | `AGENTS.md`, else `CLAUDE.md`                                   | the project's folder; read into every turn, cut at 40,000 characters              |
| AI providers, keys   | not files: the vault                                            | the user adds them on the **AI providers** page; never ask for a key in the chat  |
| Voice, Droppy, keys  | not files                                                       | the **Settings**, **Droppy**, **Interaction**, **Summon** and **Shortcuts** pages |

When a project's folder and the home folder both have a server or a skill with the same name, the project's wins, whole for whole. The workspace part of your instructions names both folders.

Droppy reads `.mcp.json` and skills again as soon as you write one with `write_file` or `edit_file`, and when its window comes forward. A new server connects within seconds, and its tools reach you from your next turn, named `mcp_<server>_<tool>`. The user sees each server's state on the **MCP servers** page in the left rail, and on the project's **Project** tab.

## Connecting an MCP server

1. Find out what the server is. Its docs give either a command, which makes it a local server (`npx`, `uvx`, `docker`, a program), or a URL, which makes it a remote one. If you are not sure, search the web; do not guess package names.
2. Choose the folder. Use the project's folder when the server belongs to this project, and the home folder when the user wants it everywhere. Ask when it is not clear.
3. Read that folder's `.mcp.json` first, if it exists, and keep every other server and key in it. Create the file when there is none.
4. Write the entry under `mcpServers`. A name is letters, digits, `.`, `_` or `-`, up to 64 characters.

A local server:

```json
{
  "mcpServers": {
    "files": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "C:/Users/me/Documents"],
      "env": { "LOG_LEVEL": "info" }
    }
  }
}
```

- `command` must be on the PATH. Check it first with `run_command` (`where npx` on Windows, `command -v npx` elsewhere). If it is missing, offer the install with `show_action` (see below) instead of running it yourself.
- `cwd` is where it starts; by default, the folder of the `.mcp.json`.
- `timeout` is in milliseconds.

A remote server:

```json
{
  "mcpServers": {
    "docs": { "type": "http", "url": "https://example.com/mcp" },
    "old": { "type": "sse", "url": "https://example.com/sse" }
  }
}
```

- `"type": "http"` is for current servers; `"sse"` is for old ones. A url entry needs one of them.
- A server that wants a token in a header: `"headers": { "Authorization": "Bearer ${GITHUB_TOKEN}" }`.
- A server that signs in with OAuth (the server's docs say "OAuth", or it answers 401 without a token): add `"oauth": true` and nothing else for auth. Droppy never opens the browser by itself. After you save the file, show the user a sign-in block: `show_action` with `sign_in` set to the server's name. Their click opens the server's sign-in page, and Droppy keeps the tokens in its vault.

`${NAME}` and `${NAME:-default}` are filled from the entry's own `env`:

- In a local server's `command`, `args` and `env`, a variable the entry does not set comes from the system's environment when the server starts, so a token can stay out of the file.
- In a remote server's `url` and `headers`, only the entry's own `env` counts, so the token sits in the file. The file is plain text: say so once. For a server that offers OAuth, prefer `"oauth": true`.

`"disabled": true` switches an entry off and keeps it.

5. After your turn, the server's tools reach you. If they do not come, ask the user what the **MCP servers** page says about it, or run its command yourself with `run_command` to see the error.

## Adding a skill

Write `<folder>/.agents/skills/<name>/SKILL.md`. It starts with a frontmatter that has a `name` and a `description`. A skill without a description is not listed. The instructions follow it:

```markdown
---
name: weekly-report
description: How to write the team's weekly report. Use when the user asks for the weekly report or a status summary.
---

# Weekly report

1. ...
```

The description decides when a skill is used, so say what it does and when to use it. Put files the skill needs beside its `SKILL.md`. The user can also make one on the **Skills** page.

## Adding a slash command

A slash command is a prepared prompt the user sends as `/name words`. Write it as `<folder>/.agents/commands/<name>.md` (`.claude/commands` and `.opencode/commands` are read too), in the project's folder or the home folder. The file's name is the command's name. An optional frontmatter `description` says what it does in the list where it is picked. The prompt follows:

```markdown
---
description: Write the release notes for a version
---

Write release notes for version $1 from the commits since the last tag. Group them by kind and keep each line short.
```

`$ARGUMENTS` is everything typed after the name. `$1`, `$2`… are single words (quotes keep words together), and the highest number takes the rest. `${path}` is the chat's folder. `` !`git log --oneline -20` `` is replaced by what that command prints, run in the chat's folder when the command is sent. Words the prompt has no place for are added after it. `new`, `compact`, `init` and `review` are Droppy's own, so a file cannot take those names.

## When the user has to do something

Use `show_action` for every step the user does or approves themselves, instead of telling them to type something:

- `command`: an install or another command line, such as `npm install -g some-mcp`. The user sees the exact command and can copy it or press Run. Run starts it in the chat's folder without a terminal, so it cannot answer questions. A command that asks something, such as `gh auth login`, is for the user to copy into their own terminal: say so. What a run did comes back to you as their next message.
- `url`: a page to open, such as one to create a token or an account, or docs to read. Only https links are allowed.
- `sign_in`: an MCP server with `"oauth": true` that needs the user to sign in.

Say in a sentence what the block is for. Then end your turn: what the user did arrives as their next message.
