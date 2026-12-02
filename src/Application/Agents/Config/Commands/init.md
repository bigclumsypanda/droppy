Create or update `AGENTS.md` at the root of `${path}`.

It is the instruction file every future chat in this folder reads first, so keep it compact: each line should tell an agent something it would likely get wrong without it. If a line would not change what an agent does, leave it out.

What the user wants it to focus on (follow it):
$ARGUMENTS

## Investigate

Read the sources that say the most first:

- `README*`, the root manifests and workspace configuration, lockfiles;
- build, test, lint, format, typecheck and code generation configuration;
- CI workflows, pre-commit hooks, task runners;
- instruction files already there (`AGENTS.md`, `CLAUDE.md`, `.cursor/rules/`, `.cursorrules`, `.github/copilot-instructions.md`).

If the architecture is still unclear, read a few files that show how the pieces are wired: the entry points, the package boundaries, the main flow. Trust scripts and configuration over prose when they disagree, and keep only what you could check.

## What to write down

- the exact commands, above all the ones an agent would guess wrong; how to run one test or check one package;
- an order that matters (for example lint, then typecheck, then test);
- packages and directories with their purpose, and the real entry points;
- quirks of the toolchain: generated code, migrations, build artifacts, environment loading, dev servers, deployment;
- quirks of the tests: fixtures, services they need, slow or flaky suites;
- rules from the existing instruction files worth keeping.

Leave out generic advice, tutorials, full file trees, the language's usual conventions and anything you could not verify. Short sections and bullets; a simple project gets a short file.

## Questions

Ask the user only what the folder cannot tell you (team conventions that are not written down, release or review habits, setup steps nobody wrote), in one short batch at most.

## Finish

If `AGENTS.md` exists, improve it in place: keep what is still true and useful, remove what is stale or vague, and bring it in line with the code. Then say in a sentence or two what you wrote, and show the main points on the whiteboard.
