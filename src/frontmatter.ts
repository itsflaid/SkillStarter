import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";

export interface SkillMeta {
  name?: string;
  description?: string;
}

export function readSkillMeta(dir: string): SkillMeta {
  const file = path.join(dir, "SKILL.md");
  if (!fs.existsSync(file)) throw new Error(`SKILL.md nggak ada di ${dir}`);
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(fs.readFileSync(file, "utf8"));
  if (!m) return {};
  try {
    const y = YAML.parse(m[1]) as Record<string, unknown> | null;
    return {
      name: typeof y?.name === "string" ? y.name : undefined,
      description: typeof y?.description === "string" ? y.description.trim().replace(/\s+/g, " ") : undefined,
    };
  } catch {
    return {};
  }
}
