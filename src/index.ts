import type { Plugin } from "@opencode-ai/plugin";
import { statSync } from "fs";

// Per-session read cache: sessionID -> Map<filePath, "mtime:size">
const readCache = new Map<string, Map<string, string>>();
// Per-session bash cache: sessionID -> Set<command>
const bashCache = new Map<string, Set<string>>();

function fingerprint(filePath: string): string {
  try {
    const st = statSync(filePath);
    return `${st.mtimeMs}:${st.size}`;
  } catch {
    return "";
  }
}

export const TokenSavingPlugin: Plugin = async () => {
  return {
    // ── Read dedup ────────────────────────────────────────────────
    // Block re-reads of unchanged files within the same session.
    // On cache hit: same fingerprint → block; changed → update and allow.
    "tool.execute.before": async (input, output) => {
      const { tool, sessionID } = input;
      const args = output.args as Record<string, unknown>;

      if (tool === "read") {
        const filePath =
          (args["file_path"] as string) ||
          (args["path"] as string) ||
          (args["filePath"] as string);

        if (filePath) {
          if (!readCache.has(sessionID)) readCache.set(sessionID, new Map());
          const cache = readCache.get(sessionID)!;
          const fp = fingerprint(filePath);
          const cached = cache.get(filePath);

          if (cached !== undefined) {
            if (cached === fp) {
              throw new Error(
                `SKIP: ${filePath} already read this session (content unchanged). Use cached knowledge instead of re-reading.`
              );
            }
            // File changed — update fingerprint and allow re-read
            cache.set(filePath, fp);
          } else {
            cache.set(filePath, fp);
          }
        }
      }

      // ── Bash diff guard + dedup ───────────────────────────────
      if (tool === "bash") {
        const command = (args["command"] as string) || "";

        // Diff guard: require compress-diff.sh for full git diff output
        if (/\bgit\s+diff\b/.test(command)) {
          const isStatOnly = /--(stat|name-only|name-status|shortstat)/.test(command);
          const isMinimalContext = /(--unified=0|-U0)/.test(command);
          const isAlreadyCompressed = /compress-diff/.test(command);

          if (!isStatOnly && !isMinimalContext && !isAlreadyCompressed) {
            throw new Error(
              "BLOCK: git diff must be piped through compress-diff.sh to reduce token usage. " +
              "Use: git diff ... | bash /path/to/compress-diff.sh"
            );
          }
        }

        // Bash dedup: block identical commands within the same session
        if (!bashCache.has(sessionID)) bashCache.set(sessionID, new Set());
        const seen = bashCache.get(sessionID)!;
        if (seen.has(command)) {
          throw new Error(
            `SKIP: identical command already run this session: ${command}`
          );
        }
        seen.add(command);
      }
    },

    // ── Session compacting (experimental) ────────────────────────
    // Fires when OpenCode is about to compact the context.
    // Analogous to Claude Code's PreCompact hook.
    "experimental.session.compacting": async (_input) => {
      // No-op for now — snapshot/restore requires Claude Code's file-based
      // mechanism which doesn't map cleanly to OpenCode's compaction model.
    },
  };
};

export default TokenSavingPlugin;
