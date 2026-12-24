# prompt-bar

One bar above the Claude Code prompt box.

- Context window fill, 5-hour limit used and 7-day limit used, each with a ring.
- Prompt cache: "warm" with minutes left and the lifetime Claude Code reports (1h or 5m), or "cold".
- **Master prompt**: rewrites the draft into a stronger prompt and puts it back without sending it.
  **Restore original** swaps it back.

The bar reads Claude Code's own figures. The only model call is the one the button makes, on the
session's current model, and it counts against your usage. A figure Claude Code does not have shows
"n/a" with the reason.

The rewrite keeps intent and facts by instruction, which is not a guarantee. A warning appears if a
number, link, email or path went missing or appeared. It does not catch changed wording. Read the
rewrite before you send it.

## Install

Needs Claude Code 2.1.358 or later (the version it was tested on). Copy this folder to
`~/.claude/skills/prompt-bar` (Windows: `%USERPROFILE%\.claude\skills\prompt-bar`) and start a new
session. To remove it, delete that folder.

## Tests

`claude plugin test .`
