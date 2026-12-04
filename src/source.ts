import path from "node:path";
import { expandHome } from "./util.js";
import { idRe } from "./schema.js";

export type Source =
  | { type: "github"; owner: string; repo: string; path: string; ref?: string }
  | { type: "local"; path: string };

const NAME_RE = /^[A-Za-z0-9_.-]+$/;

/** github:owner/repo[/sub/path][@ref]  |  local:/abs/or/~/path */
export function parseSource(input: string): Source {
  if (input.startsWith("local:")) {
    return { type: "local", path: path.resolve(expandHome(input.slice(6))) };
  }
  if (input.startsWith("github:")) {
    const rest = input.slice(7);
    const at = rest.indexOf("@");
    const body = at === -1 ? rest : rest.slice(0, at);
    const ref = at === -1 ? undefined : rest.slice(at + 1);
    if (ref !== undefined && !/^[\w./-]+$/.test(ref)) throw new Error(`Ref nggak valid di "${input}"`);
    const [owner, repo, ...sub] = body.split("/").filter(Boolean);
    if (!owner || !repo || !NAME_RE.test(owner) || !NAME_RE.test(repo)) {
      throw new Error(`Source nggak valid: "${input}" (format: github:owner/repo/path[@ref])`);
    }
    if (sub.some((s) => s === ".." || s === ".")) throw new Error(`Path nggak boleh ada ".." di "${input}"`);
    return { type: "github", owner, repo, path: sub.join("/"), ref };
  }
  throw new Error(`Source nggak dikenal: "${input}". Pakai github:owner/repo/path[@ref] atau local:path`);
}

export function formatSource(s: Source, withRef = true): string {
  if (s.type === "local") return `local:${s.path}`;
  const base = `github:${s.owner}/${s.repo}${s.path ? `/${s.path}` : ""}`;
  return withRef && s.ref ? `${base}@${s.ref}` : base;
}

/** Identitas source tanpa ref — dipakai buat deteksi bentrok id. */
export function sourceKey(source: string): string {
  return formatSource(parseSource(source), false);
}

/** Terima shorthand: owner/repo/path, ./relatif, ~/abs. */
export function normalizeSource(input: string): string {
  if (input.startsWith("github:") || input.startsWith("local:")) return input;
  if (/^(\.{1,2}\/|\/|~)/.test(input)) return `local:${input}`;
  if (/^[\w.-]+\/[\w.-]+/.test(input)) return `github:${input}`;
  return input;
}

export function isDirectSource(ref: string): boolean {
  return ref.startsWith("github:") || ref.startsWith("local:");
}

export function deriveId(source: string): string {
  const s = parseSource(source);
  const raw = s.type === "local" ? path.basename(s.path) : s.path ? s.path.split("/").pop()! : s.repo;
  const id = raw.replace(/[^A-Za-z0-9._-]/g, "-").replace(/^[^A-Za-z0-9]+/, "");
  if (!idRe.test(id)) throw new Error(`Nggak bisa nentuin id skill dari "${source}"`);
  return id;
}
