import fs from "node:fs";
import path from "node:path";
import { readSkillMeta } from "./frontmatter.js";
import type { Lock } from "./schema.js";
import type { Scope } from "./state.js";

const START = "<!-- skillstarter:start -->";
const END = "<!-- skillstarter:end -->";

function buildBlock(scope: Scope, lock: Lock): string {
  const lines = [START, "## Active Skills", "", "Dikelola `skillstarter`. Jangan edit di antara marker ini, bakal di-generate ulang.", ""];
  for (const [id, e] of Object.entries(lock.skills).sort(([a], [b]) => a.localeCompare(b))) {
    let desc = "";
    try {
      desc = readSkillMeta(path.join(scope.root, e.installedTo[0])).description ?? "";
    } catch {
      /* skill belum ada di disk, lewati deskripsinya */
    }
    if (desc.length > 160) desc = `${desc.slice(0, 157)}...`;
    lines.push(`- **${id}** (\`${e.installedTo[0]}\`)${desc ? `: ${desc}` : ""}`);
  }
  // buang catatan yang sudah tercakup utuh di catatan preset lain (preset gabungan vs preset induknya)
  const all = Object.entries(lock.notes);
  const notes = all.filter(([k, v]) => !all.some(([k2, v2]) => k2 !== k && (v2.includes(v) && (v2.length > v.length || k2 < k))));
  if (notes.length) {
    lines.push("", "### Catatan preset", "");
    for (const [preset, note] of notes) lines.push(`- **${preset}**: ${note}`);
  }
  lines.push(END);
  return lines.join("\n");
}

/** Tulis ulang blok di antara marker; isi AGENTS.md lainnya nggak disentuh. */
export function updateAgentsMd(scope: Scope, lock: Lock): "written" | "removed" | "none" {
  if (scope.global) return "none";
  const file = path.join(scope.root, "AGENTS.md");
  const existing = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  const has = existing.includes(START) && existing.includes(END);
  const empty = Object.keys(lock.skills).length === 0;

  if (empty) {
    if (!has) return "none";
    const cleaned = existing.replace(new RegExp(`\\n*${START}[\\s\\S]*?${END}\\n*`), "\n");
    fs.writeFileSync(file, cleaned.trim() ? cleaned.replace(/^\n+/, "") : "");
    if (!cleaned.trim()) fs.rmSync(file);
    return "removed";
  }

  const block = buildBlock(scope, lock);
  let next: string;
  if (has) next = existing.replace(new RegExp(`${START}[\\s\\S]*?${END}`), () => block);
  else next = existing ? `${existing.replace(/\s*$/, "")}\n\n${block}\n` : `${block}\n`;
  if (next === existing) return "none";
  fs.writeFileSync(file, next);
  return "written";
}
