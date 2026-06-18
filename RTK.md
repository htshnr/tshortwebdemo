# RTK - Rust Token Killer (Codex CLI)

RTK is a token-optimized shell-command proxy. It runs normal commands and compresses/filter outputs so Codex spends fewer context tokens on routine terminal results.

## Rule

Prefix normal shell commands with `rtk`.

Examples:

```bash
rtk git status
rtk bun test
rtk rg "Ready to watch"
```

## Meta Commands

Run these directly:

```bash
rtk --version
rtk gain
rtk gain --history
rtk proxy <cmd>
```

## Fallback

If `rtk` is unavailable or blocks a necessary command, run the underlying command normally and mention the fallback.
