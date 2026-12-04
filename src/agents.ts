import path from "node:path";
import type { Config } from "./schema.js";

/**
 * Lokasi folder skill per agent. Path agent suka berubah antar versi,
 * jadi semua bisa dioverride lewat `agentDirs` di ~/.skillstarter/config.json
 * atau pakai "dir:<path>" langsung di --agent.
 *   project = relatif ke root projek, global = relatif ke home.
 */
export const DEFAULT_AGENT_DIRS: Record<string, { project: string; global: string }> = {
  "claude-code": { project: ".claude/skills", global: ".claude/skills" },
  opencode: { project: ".opencode/skills", global: ".config/opencode/skills" },
  codex: { project: ".agents/skills", global: ".codex/skills" },
  agents: { project: ".agents/skills", global: ".agents/skills" },
};

export function knownAgents(cfg?: Config): string[] {
  return [...new Set([...Object.keys(DEFAULT_AGENT_DIRS), ...Object.keys(cfg?.agentDirs ?? {})])];
}

export function parseAgents(csv: string, cfg?: Config): string[] {
  const list = csv.split(",").map((s) => s.trim()).filter(Boolean);
  if (list.length === 0) throw new Error("Daftar agent kosong.");
  const known = knownAgents(cfg);
  for (const a of list) {
    if (a.startsWith("dir:")) {
      const d = a.slice(4);
      if (!d || path.isAbsolute(d) || d.split("/").includes("..")) throw new Error(`dir nggak valid: "${a}" (harus relatif, tanpa "..")`);
      continue;
    }
    if (!known.includes(a)) throw new Error(`Agent "${a}" nggak dikenal. Pilihan: ${known.join(", ")}, atau dir:<path>`);
  }
  return [...new Set(list)];
}

/** Folder tujuan (relatif ke root scope), duplikat digabung. */
export function targetDirs(agents: string[], global: boolean, cfg?: Config): string[] {
  const dirs = agents.map((a) => {
    if (a.startsWith("dir:")) return a.slice(4).replace(/\/+$/, "");
    const m = cfg?.agentDirs[a] ?? DEFAULT_AGENT_DIRS[a];
    if (!m) throw new Error(`Agent "${a}" nggak dikenal.`);
    return global ? m.global : m.project;
  });
  return [...new Set(dirs)];
}
