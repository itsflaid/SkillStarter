import fs from "node:fs";
import path from "node:path";
import { fetchText } from "./github.js";
import { RegistrySchema, type Preset, type Registry, type RegistrySkill } from "./schema.js";
import { parseSource } from "./source.js";
import { expandHome, readJson, stateDir, writeJson } from "./util.js";

type Loc =
  | { kind: "github"; owner: string; repo: string; path: string; ref?: string }
  | { kind: "url"; url: string }
  | { kind: "local"; file: string };

export interface LoadedRegistry {
  name: string;
  source: string;
  data: Registry;
  fromCache: boolean;
  /** Ubah source relatif (./skills/x) jadi absolut sesuai lokasi registry. */
  expand(src: string): string;
}

function locate(source: string): Loc {
  if (source.startsWith("github:")) {
    const s = parseSource(source);
    if (s.type !== "github") throw new Error("unreachable");
    let p = s.path || "registry.json";
    if (!p.endsWith(".json")) p = `${p}/registry.json`;
    return { kind: "github", owner: s.owner, repo: s.repo, path: p, ref: s.ref };
  }
  if (/^https?:\/\//.test(source)) return { kind: "url", url: source };
  let f = path.resolve(expandHome(source.startsWith("local:") ? source.slice(6) : source));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "registry.json");
  return { kind: "local", file: f };
}

async function readRaw(loc: Loc): Promise<string> {
  if (loc.kind === "local") return fs.readFileSync(loc.file, "utf8");
  if (loc.kind === "url") return fetchText(loc.url);
  return fetchText(`https://raw.githubusercontent.com/${loc.owner}/${loc.repo}/${loc.ref ?? "HEAD"}/${loc.path}`);
}

export async function loadRegistry(name: string, source: string): Promise<LoadedRegistry> {
  const loc = locate(source);
  const cacheFile = path.join(stateDir(), "cache", `${name}.json`);
  let raw: string;
  let fromCache = false;
  try {
    raw = await readRaw(loc);
    if (loc.kind !== "local") writeJson(cacheFile, JSON.parse(raw));
  } catch (e) {
    const cached = loc.kind === "local" ? null : readJson<unknown>(cacheFile);
    if (!cached) throw new Error(`Registry "${name}" (${source}) gagal dimuat: ${(e as Error).message}`);
    raw = JSON.stringify(cached);
    fromCache = true;
  }
  let parsed: Registry;
  try {
    parsed = RegistrySchema.parse(JSON.parse(raw));
  } catch (e) {
    throw new Error(`Registry "${name}" nggak valid: ${(e as Error).message}`);
  }
  const expand = (src: string): string => {
    if (src.startsWith("./") || src.startsWith("../")) {
      if (loc.kind === "github") {
        const joined = path.posix.normalize(path.posix.join(path.posix.dirname(loc.path), src));
        if (joined.startsWith("..")) throw new Error(`Source "${src}" keluar dari repo registry "${name}"`);
        return `github:${loc.owner}/${loc.repo}/${joined}${loc.ref ? `@${loc.ref}` : ""}`;
      }
      if (loc.kind === "local") return `local:${path.resolve(path.dirname(loc.file), src)}`;
      throw new Error(`Registry "${name}" (URL) nggak bisa pakai source relatif "${src}"`);
    }
    parseSource(src); // validasi
    return src;
  };
  return { name, source, data: parsed, fromCache, expand };
}

export interface SkillHit {
  reg: LoadedRegistry;
  id: string;
  entry: RegistrySkill;
  source: string;
}
export interface PresetHit {
  reg: LoadedRegistry;
  id: string;
  preset: Preset;
}

export class Catalog {
  constructor(readonly registries: LoadedRegistry[]) {}

  private split(ref: string): { reg?: string; id: string } {
    const i = ref.indexOf("/");
    if (i > 0 && this.registries.some((r) => r.name === ref.slice(0, i))) return { reg: ref.slice(0, i), id: ref.slice(i + 1) };
    return { id: ref };
  }

  findSkills(ref: string, prefer?: LoadedRegistry): SkillHit[] {
    const { reg, id } = this.split(ref);
    const pool = this.registries.filter((r) => !reg || r.name === reg);
    const hits = pool.flatMap((r) => (r.data.skills[id] ? [{ reg: r, id, entry: r.data.skills[id], source: r.expand(r.data.skills[id].source) }] : []));
    const own = !reg && prefer ? hits.filter((h) => h.reg === prefer) : [];
    return own.length ? own : hits;
  }

  findPresets(ref: string, prefer?: LoadedRegistry): PresetHit[] {
    const { reg, id } = this.split(ref);
    const pool = this.registries.filter((r) => !reg || r.name === reg);
    const hits = pool.flatMap((r) => (r.data.presets[id] ? [{ reg: r, id, preset: r.data.presets[id] as Preset }] : []));
    const own = !reg && prefer ? hits.filter((h) => h.reg === prefer) : [];
    return own.length ? own : hits;
  }

  allSkills(): SkillHit[] {
    return this.registries.flatMap((r) => Object.keys(r.data.skills).map((id) => this.findSkills(`${r.name}/${id}`)[0]));
  }
  allPresets(): PresetHit[] {
    return this.registries.flatMap((r) => Object.keys(r.data.presets).map((id) => this.findPresets(`${r.name}/${id}`)[0]));
  }
  /** Id yang muncul di lebih dari satu registry perlu prefix. */
  isAmbiguous(id: string): boolean {
    return this.registries.filter((r) => r.data.skills[id]).length > 1;
  }
}

function one<T>(hits: T[], ref: string, ctx: string): T {
  if (hits.length === 0) throw new Error(`"${ref}" nggak ketemu (${ctx}).`);
  if (hits.length > 1) throw new Error(`"${ref}" ambigu di ${ctx}; tulis pakai prefix registry (nama-registry/${ref}).`);
  return hits[0];
}

/** Ekspansi preset (extends rekursif, dedupe, deteksi siklus). */
export function resolvePreset(catalog: Catalog, root: PresetHit): { skills: SkillHit[]; notes: string[] } {
  const seen = new Map<string, SkillHit>();
  const notes: string[] = [];

  const walk = (h: PresetHit, stack: string[]) => {
    const key = `${h.reg.name}/${h.id}`;
    if (stack.includes(key)) throw new Error(`Siklus preset: ${[...stack, key].join(" → ")}`);
    for (const ext of h.preset.extends) {
      walk(one(catalog.findPresets(ext, h.reg), ext, `preset ${key}`), [...stack, key]);
    }
    for (const s of h.preset.skills) {
      const hit = one(catalog.findSkills(s, h.reg), s, `preset ${key}`);
      const prev = seen.get(hit.id);
      if (prev && prev.source !== hit.source) {
        throw new Error(`Bentrok di preset ${key}: skill "${hit.id}" nunjuk ke dua source beda (${prev.source} vs ${hit.source}).`);
      }
      seen.set(hit.id, hit);
    }
    if (h.preset.agentsMd) notes.push(h.preset.agentsMd);
  };
  walk(root, []);
  return { skills: [...seen.values()], notes };
}
