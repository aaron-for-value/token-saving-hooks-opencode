# opencode-plugin-token-saving-hooks

Token-saving [OpenCode](https://opencode.ai) plugin, adapted from [token-saving-hooks-claude-code](https://github.com/aaron-for-value/token-saving-hooks-claude-code).

| Hook | Trigger | Effect |
|---|---|---|
| Read dedup | Read same file twice in a session | Blocks re-read if content unchanged |
| Bash diff guard | `git diff` without compression | Blocks and requires piping through compress-diff |
| Bash dedup | Identical bash command repeated | Blocks duplicate execution |

> **Not available vs Claude Code:** Prompt compression (no blocking prompt hook), ctx auto-compact (no slash command), context snapshot/restore (compacting hook is experimental, no file-based mechanism).

---

## Installation

```bash
npm install opencode-plugin-token-saving-hooks
```

Add to `opencode.json` in your project:

```json
{
  "plugin": ["opencode-plugin-token-saving-hooks"]
}
```

---

## Compress-diff

When OpenCode runs `git diff`, it will be blocked. Use the companion script from [token-saving-hooks-claude-code](https://github.com/aaron-for-value/token-saving-hooks-claude-code):

```bash
git diff | bash /path/to/compress-diff.sh
```

---

## Known limitations

- Prompt compression is not available — OpenCode has no hook that can intercept and modify a user message before it reaches the LLM.
- `experimental.session.compacting` is registered but is a no-op — OpenCode's compaction model differs from Claude Code's file-based snapshot mechanism.
- Windows: supported (pure TypeScript, no bash dependency in the plugin itself).
