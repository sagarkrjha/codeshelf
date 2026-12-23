# Codeshelf Roadmap

This roadmap reflects realistic priorities for Codeshelf as a **free, local-first developer snippet and engineering-context library**.

## Shipped (`0.4.x`)

- Structured snippet context (`problemStatement`, `limitations`, `sourceUrl`, `relatedSnippetIds`)
- Weighted lexical search with match explanations (`rankSnippetsWithReasons()`) in VS Code and Web (`Ranked` toggle)
- Single-step VS Code contextual search and capture prompts
- Hardened local storage (`~/.codeshelf/snippets.json`): atomic writes, PID/token lockfiles, corrupt-file preservation, deletion tombstones, logical version tie-breaking
- Built-in revision history with Myers diff and revert
- Duplicate snippet detection (`findDuplicateSnippets` / `DuplicateSnippetsBadge`)
- Cross-platform CI (`ubuntu-latest`, `windows-latest`, `macos-latest`) and automated `v0.4.1` releases (Windows, macOS, Linux desktop + VS Code `.vsix`)
- Web landing page and product-first README

## Planned Next

- **Local MCP Server**: Read/search access over `~/.codeshelf/snippets.json` so coding agents (Cursor, Claude Code, Copilot) can retrieve saved solutions, problem statements, and limitations.
- **Multi-Device Sync Guide**: Practical documentation for syncing `~/.codeshelf` across machines via Git or Syncthing.
- **Search Quality Evaluation**: Benchmark suite for real natural-language engineering queries and targeted ranking improvements.
- **Desktop Quick Capture**: Lightweight clipboard/shortcut capture flow with problem context prompts.
- **Optional Code Formatting**: In-editor formatting support for common languages.

## Out of Scope (Non-Goals)

- Mandatory user accounts or proprietary cloud lock-in
- Built-in usage telemetry or tracking
- Heavy ambient background daemons that passively record everything on your machine
- Turning Codeshelf into a general-purpose note/whiteboard/HTTP-client suite

## Feedback

Have an idea or want to discuss priorities? Open a topic in [GitHub Discussions](https://github.com/sagarkrjha/codeshelf/discussions).
