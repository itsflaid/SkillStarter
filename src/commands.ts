import path from "node:path";
import { updateAgentsMd } from "./agentsmd.js";
import { DEFAULT_AGENT_DIRS, knownAgents, parseAgents, targetDirs } from "./agents.js";
import { loadConfig, saveConfig } from "./config.js";
import { detectPresets } from "./detect.js";
import { readSkillMeta } from "./frontmatter.js";
import { resolveSha } from "./github.js";
import { assertSkillDir, installOne, prepare, uninstall, type Ctx, type Plan } from "./install.js";
import { Catalog, loadRegistry, resolvePreset, type LoadedRegistry, type PresetHit, type SkillHit } from "./registry.js";
import { pickInteractive } from "./picker.js";
import { RegistrySchema, idRe, type Lock, type Manifest } from "./schema.js";
import { deriveId, isDirectSource, normalizeSource, parseSource } from "./source.js";
import { getScope, readLock, readManifest, writeLock, writeManifest, type Scope } from "./state.js";
import { guard, interactive, p, ui } from "./ui.js";
import { fileMap, hashDir, lexists, readJson, uniq, writeJson } from "./util.js";

export interface Opts {
  global?: boolean;
  agent?: string;
  force?: boolean;
  yes?: boolean;
  link?: boolean;
  from?: string;
  agentsMd?: boolean;
  available?: boolean;
  preset?: string | boolean;
  skill?: string;
  registry?: string;
}

const csv = (s?: string | boolean) => (typeof s === "string" && s ? s.split(",").map((x) => x.trim()).filter(Boolean) : []);
const idOfRef = (ref: string) => (isDirectSource(ref) ? deriveId(ref) : ref.split("/").pop()!);

const CATEGORY_LABELS: Record<string, string> = {
  frontend: "Frontend & Desain",
  framework: "Framework Web",
  library: "Library UI & Animasi",
  backend: "Backend & API",
  database: "Database & Auth",
  mobile: "Mobile",
  security: "Keamanan",
  audit: "Review & Audit",
  workflow: "Workflow & Tooling",
};
const CATEGORY_ORDER = ["frontend", "framework", "library", "backend", "database", "mobile", "security", "audit", "workflow"];

function groupByCategory<T>(items: T[], getCat: (t: T) => string | undefined): { key: string; label: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = getCat(item) || "other";
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(item);
  }
  const keys = [...map.keys()].sort((a, b) => {
    const ia = CATEGORY_ORDER.indexOf(a);
    const ib = CATEGORY_ORDER.indexOf(b);
    if (a === "other") return 1;
    if (b === "other") return -1;
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.localeCompare(b);
  });
  return keys.map((key) => ({
    key,
    label: key === "other" ? "Lainnya" : (CATEGORY_LABELS[key] ?? key),
    items: map.get(key)!,
  }));
}

/* ------------------------------------------------------------------ helpers */

async function openCatalog(cwdRoot?: string): Promise<Catalog> {
  const regs: LoadedRegistry[] = [];
  for (const r of loadConfig().registries) {
    try {
      const l = await loadRegistry(r.name, r.source);
      if (l.fromCache) ui.warn(`Registry "${r.name}" nggak bisa diakses, pakai cache terakhir.`);
      regs.push(l);
    } catch (e) {
      ui.warn((e as Error).message);
    }
  }
  // Auto-include local registry in project if present
  const root = cwdRoot ?? process.cwd();
  const candidates = [path.join(root, "registry", "registry.json"), path.join(root, "registry.json")];
  for (const p of candidates) {
    if (lexists(p)) {
      try {
        const l = await loadRegistry("local", p);
        regs.push(l);
        break; // use first found
      } catch (e) {
        // ignore
      }
    }
  }
  return new Catalog(regs);
}

async function promptAgents(initial?: string[]): Promise<string[]> {
  const cfg = loadConfig();
  const sel = guard(
    await p.multiselect({
      message: "Agent mana yang dipake? (spasi buat pilih)",
      options: [
        ...knownAgents(cfg).map((a) => ({ value: a, label: a, hint: (cfg.agentDirs[a] ?? DEFAULT_AGENT_DIRS[a])?.project })),
        { value: "__custom", label: "custom folder…", hint: "dir:<path>" },
      ],
      initialValues: initial ?? ["claude-code"],
      required: true,
    }),
  );
  const agents = sel.filter((a) => a !== "__custom");
  if (sel.includes("__custom")) {
    const d = guard(
      await p.text({
        message: "Folder skill (relatif ke root projek)",
        placeholder: ".cursor/skills",
        validate: (v) => (!v || path.isAbsolute(v) || v.split("/").includes("..") ? "Harus path relatif tanpa .." : undefined),
      }),
    );
    agents.push(`dir:${d}`);
  }
  return parseAgents(agents.join(","), cfg);
}

async function ensureManifest(scope: Scope, opts: Opts): Promise<Manifest> {
  const cfg = loadConfig();
  const wanted = opts.agent ? parseAgents(opts.agent, cfg) : undefined;
  let m = readManifest(scope);
  if (!m) {
    let agents = wanted;
    if (!agents) {
      if (!interactive()) throw new Error("Belum ada manifest. Kasih --agent, misal: --agent claude-code,opencode");
      agents = await promptAgents();
    }
    m = { agents, presets: [], skills: [] };
  } else if (wanted) {
    m.agents = uniq([...m.agents, ...wanted]);
  }
  return m;
}

function requireManifest(scope: Scope): Manifest {
  const m = readManifest(scope);
  if (!m) throw new Error(`Belum ada ${path.basename(scope.manifestPath)}. Jalanin "skillstarter init" atau "skillstarter add" dulu.`);
  return m;
}

async function chooseSkill(catalog: Catalog, ref: string): Promise<SkillHit> {
  const hits = catalog.findSkills(ref);
  if (hits.length === 1) return hits[0];
  if (hits.length === 0) {
    const regs = catalog.registries.map((r) => r.name).join(", ") || "tidak ada yang kebuka";
    throw new Error(`Skill "${ref}" nggak ketemu (registry: ${regs}). Bisa juga langsung: skillstarter add github:owner/repo/path`);
  }
  if (!interactive()) throw new Error(`"${ref}" ada di beberapa registry (${hits.map((h) => `${h.reg.name}/${h.id}`).join(", ")}). Tulis pakai prefix.`);
  return guard(await p.select({ message: `"${ref}" ada di beberapa registry, pilih satu:`, options: hits.map((h) => ({ value: h, label: `${h.reg.name}/${h.id}`, hint: h.source })) }));
}

async function choosePreset(catalog: Catalog, ref: string): Promise<PresetHit> {
  const hits = catalog.findPresets(ref);
  if (hits.length === 1) return hits[0];
  if (hits.length === 0) throw new Error(`Preset "${ref}" nggak ketemu. Cek: skillstarter list --available`);
  if (!interactive()) throw new Error(`Preset "${ref}" ada di beberapa registry (${hits.map((h) => `${h.reg.name}/${h.id}`).join(", ")}). Tulis pakai prefix.`);
  return guard(await p.select({ message: `Preset "${ref}" ada di beberapa registry, pilih satu:`, options: hits.map((h) => ({ value: h, label: `${h.reg.name}/${h.id}` })) }));
}

function finish(scope: Scope, manifest: Manifest, lock: Lock, opts: Opts) {
  writeManifest(scope, manifest);
  writeLock(scope, lock);
  if (!scope.global && opts.agentsMd !== false) {
    if (updateAgentsMd(scope, lock) === "written") ui.info("AGENTS.md diperbarui (blok skillstarter).");
  }
}

interface Request {
  presets: string[];
  skills: string[];
}

/** Inti add / use / init / sync: resolve request → plan → install semua yang ada di lock. */
async function applyChanges(scope: Scope, manifest: Manifest, req: Request, opts: Opts, catalog?: Catalog): Promise<void> {
  const cfg = loadConfig();
  const lock = readLock(scope);
  const plans = new Map<string, Plan>();
  const getCatalog = async () => (catalog ??= await openCatalog(scope.root));

  for (const ref of req.skills) {
    if (isDirectSource(ref)) {
      parseSource(ref);
      const id = deriveId(ref);
      plans.set(id, { id, source: ref, via: ["manual"], link: opts.link });
      if (!manifest.skills.includes(ref)) manifest.skills.push(ref);
      continue;
    }
    const hit = await chooseSkill(await getCatalog(), ref);
    plans.set(hit.id, { id: hit.id, source: hit.source, via: ["manual"], link: opts.link });
    const stored = (await getCatalog()).isAmbiguous(hit.id) ? `${hit.reg.name}/${hit.id}` : ref;
    if (!manifest.skills.includes(stored)) manifest.skills.push(stored);
  }

  for (const ref of req.presets) {
    const cat = await getCatalog();
    const ph = await choosePreset(cat, ref);
    const key = `${ph.reg.name}/${ph.id}`;
    const { skills, notes } = resolvePreset(cat, ph);
    for (const s of skills) {
      const prev = plans.get(s.id);
      if (prev && prev.source !== s.source) throw new Error(`Bentrok: skill "${s.id}" nunjuk ke dua source beda (${prev.source} vs ${s.source}).`);
      plans.set(s.id, { id: s.id, source: s.source, via: uniq([...(prev?.via ?? []), `preset:${key}`]), link: prev?.link });
    }
    if (notes.length) lock.notes[key] = notes.join(" ");
    if (!manifest.presets.includes(key)) manifest.presets.push(key);
    ui.info(`Preset ${key}: ${skills.map((s) => s.id).join(", ") || "(kosong)"}`);
  }

  // Gabung dengan isi lock supaya semua target (termasuk agent baru) tetap konsisten.
  const all = new Map<string, Plan>();
  for (const [id, e] of Object.entries(lock.skills)) all.set(id, { id, source: e.source, via: e.via, link: e.link, useLocked: true });
  for (const [id, plan] of plans) {
    const prev = lock.skills[id];
    all.set(id, { ...plan, useLocked: !!prev && prev.source === plan.source });
  }

  const ctx: Ctx = { scope, targets: targetDirs(manifest.agents, scope.global, cfg), lock, force: !!opts.force };
  let installed = 0;
  let unchanged = 0;
  let failed = 0;
  for (const plan of all.values()) {
    try {
      const r = await installOne(ctx, plan);
      if (r.status === "unchanged") unchanged++;
      else if (r.status === "skipped") {
        failed++;
        ui.warn(`${r.id}: ${r.reason}`);
      } else {
        installed++;
        const e = lock.skills[r.id];
        ui.ok(`${r.status === "updated" ? "~" : "+"} ${r.id}${e.sha ? ` @${e.sha.slice(0, 7)}` : e.link ? " (link)" : ""} → ${e.installedTo.join(", ")}`);
      }
    } catch (e) {
      failed++;
      ui.err(`${plan.id}: ${(e as Error).message}`);
    }
  }
  finish(scope, manifest, lock, opts);
  ui.info(`${installed} terpasang/diperbarui, ${unchanged} sudah sesuai${failed ? `, ${failed} gagal/dilewati` : ""}.`);
  if (failed) process.exitCode = 1;
}

/* ----------------------------------------------------------------- commands */

function skillGroupOptions(catalog: Catalog, all: SkillHit[]) {
  const groups = groupByCategory(all, (h) => h.entry.category);
  const out: Record<string, { value: string; label: string; hint?: string }[]> = {};
  for (const g of groups) {
    out[g.label] = g.items.map((h) => ({
      value: catalog.isAmbiguous(h.id) ? `${h.reg.name}/${h.id}` : h.id,
      label: h.id,
      hint: h.entry.description,
    }));
  }
  return out;
}

export async function cmdAdd(names: string[], opts: Opts): Promise<void> {
  const scope = getScope(!!opts.global);
  const manifest = await ensureManifest(scope, opts);
  const catalog = await openCatalog(scope.root);
  const refs = [...names];
  if (opts.from) {
    const src = normalizeSource(opts.from);
    parseSource(src);
    refs.push(src);
  }

  const req: Request = { presets: [], skills: [] };

  if (refs.length === 0) {
    if (!interactive()) throw new Error("Sebutin skill/preset-nya: skillstarter add <nama...>  atau  --from github:owner/repo/path");
    const picked = await pickInteractive(catalog);
    if (!picked || (picked.skills.length === 0 && picked.presets.length === 0)) {
      ui.info("Nggak ada yang dipilih.");
      return;
    }
    req.skills = picked.skills;
    req.presets = picked.presets;
    await applyChanges(scope, manifest, req, opts, catalog);
    return;
  }

  // non-interaktif: --preset => semua argumen dianggap preset, kalau tidak => skill (fallback ke preset kalau skill nggak ketemu)
  const asPreset = opts.preset === true;
  for (const ref of refs) {
    if (isDirectSource(ref)) {
      parseSource(ref);
      req.skills.push(ref);
      continue;
    }
    if (asPreset) {
      req.presets.push(ref);
      continue;
    }
    const skillHits = catalog.findSkills(ref);
    const presetHits = catalog.findPresets(ref);
    if (skillHits.length > 0) {
      req.skills.push(ref);
    } else if (presetHits.length > 0) {
      req.presets.push(ref);
    } else {
      throw new Error(`"${ref}" nggak ketemu sebagai skill atau preset. Cek: skillstarter list --available`);
    }
  }

  await applyChanges(scope, manifest, req, opts, catalog);
}

export async function cmdInit(opts: Opts): Promise<void> {
  const scope = getScope(false);
  const interactiveMode = interactive() && !opts.yes;
  ui.intro("skillstarter");
  if (readManifest(scope)) ui.warn("skills.json udah ada, aku lanjut nambahin ke situ.");
  const manifest = await ensureManifest(scope, opts);
  const catalog = await openCatalog(scope.root);

  let presets = csv(opts.preset);
  let skills = csv(opts.skill);
  if (interactiveMode && presets.length === 0 && skills.length === 0) {
    const allPresets = catalog.allPresets();
    if (allPresets.length) {
      const detected = detectPresets(catalog, scope.root).map((h) => `${h.reg.name}/${h.id}`);
      if (detected.length) ui.info(`Kebaca dari package.json: ${detected.join(", ")}`);
      presets = guard(
        await p.multiselect({
          message: "Preset (kumpulan skill)",
          options: allPresets.map((h) => ({ value: `${h.reg.name}/${h.id}`, label: `${h.reg.name}/${h.id}`, hint: h.preset.description })),
          initialValues: detected,
          required: false,
        }),
      );
    }
    const allSkills = catalog.allSkills();
    if (allSkills.length) {
      skills = guard(
        await p.groupMultiselect({
          message: "Skill mentah tambahan (opsional)",
          options: skillGroupOptions(catalog, allSkills),
          required: false,
        }),
      );
    }
  }
  if (presets.length === 0 && skills.length === 0) {
    writeManifest(scope, manifest);
    ui.outro("skills.json dibuat. Tambah skill kapan aja: skillstarter add / use");
    return;
  }
  await applyChanges(scope, manifest, { presets, skills }, opts, catalog);
  ui.outro("Kelar. Commit skills.json + skills.lock.json biar bisa di-sync di device lain.");
}

export async function cmdRemove(names: string[], opts: Opts): Promise<void> {
  const scope = getScope(!!opts.global);
  const manifest = requireManifest(scope);
  const lock = readLock(scope);
  const ctx: Ctx = { scope, targets: [], lock, force: !!opts.force };

  if (names.length === 0) {
    if (!interactive()) throw new Error("Sebutin yang mau dihapus: skillstarter remove <nama...>");
    const options = [
      ...manifest.presets.map((p) => ({ value: `preset:${p}`, label: p, hint: "preset" })),
      ...Object.keys(lock.skills).map((id) => ({ value: `skill:${id}`, label: id, hint: lock.skills[id].via.join(", ") || "skill" })),
    ];
    if (options.length === 0) {
      ui.info("Nggak ada skill/preset yang terpasang.");
      return;
    }
    const picked = guard(await p.multiselect({
      message: "Pilih yang mau dihapus",
      options,
      required: true,
    })) as string[];
    names.push(...picked.map((v) => v.replace(/^(preset|skill):/, "")));
  }

  const drop = (id: string, restoreVia: string[]) => {
    try {
      uninstall(ctx, id);
      ui.ok(`- ${id}`);
    } catch (e) {
      lock.skills[id].via = restoreVia;
      ui.err(`${id}: ${(e as Error).message}`);
      process.exitCode = 1;
    }
  };

  for (const name of names) {
    const presetKey = manifest.presets.find((k) => k === name || k.endsWith(`/${name}`));
    if (presetKey) {
      manifest.presets = manifest.presets.filter((k) => k !== presetKey);
      delete lock.notes[presetKey];
      for (const [id, e] of Object.entries(lock.skills)) {
        if (!e.via.includes(`preset:${presetKey}`)) continue;
        const before = e.via;
        e.via = e.via.filter((v) => v !== `preset:${presetKey}`);
        if (e.via.length === 0) drop(id, before);
        else ui.info(`${id} tetap dipasang (masih dipakai: ${e.via.join(", ")})`);
      }
      continue;
    }
    const ref = manifest.skills.find((r) => r === name || idOfRef(r) === name);
    const id = ref ? idOfRef(ref) : name;
    const e = lock.skills[id];
    if (!ref && !e) { ui.warn(`"${name}" sudah nggak ada, dilewati.`); continue; }
    manifest.skills = manifest.skills.filter((r) => r !== ref);
    if (e) {
      const before = e.via;
      // tag preset yang udah nggak ada di manifest dianggap yatim, ikut dibuang
      e.via = e.via.filter((v) => v !== "manual" && !(v.startsWith("preset:") && !manifest.presets.includes(v.slice(7))));
      if (e.via.length === 0) drop(id, before);
      else ui.info(`${id} tetap dipasang (masih dipakai: ${e.via.join(", ")})`);
    }
  }
  finish(scope, manifest, lock, opts);
}

export async function cmdSync(opts: Opts): Promise<void> {
  const scope = getScope(!!opts.global);
  const manifest = requireManifest(scope);
  const lock = readLock(scope);
  const skills = manifest.skills.filter((r) => !lock.skills[idOfRef(r)]?.via.includes("manual"));
  const presets = manifest.presets.filter((k) => !Object.values(lock.skills).some((e) => e.via.includes(`preset:${k}`)));
  await applyChanges(scope, manifest, { skills, presets }, opts, await openCatalog(scope.root));
}

function summarizeDiff(oldDir: string, newDir: string): string[] {
  const a = lexists(oldDir) ? fileMap(oldDir) : new Map<string, string>();
  const b = fileMap(newDir);
  const lines: string[] = [];
  for (const k of b.keys()) if (!a.has(k)) lines.push(`+ ${k}`);
  for (const k of a.keys()) if (!b.has(k)) lines.push(`- ${k}`);
  for (const [k, h] of b) if (a.has(k) && a.get(k) !== h) lines.push(`~ ${k}`);
  return lines;
}

export async function cmdUpdate(names: string[], opts: Opts): Promise<void> {
  const scope = getScope(!!opts.global);
  const manifest = requireManifest(scope);
  const lock = readLock(scope);
  const ctx: Ctx = { scope, targets: targetDirs(manifest.agents, scope.global, loadConfig()), lock, force: !!opts.force };
  const ids = names.length ? names.map((n) => idOfRef(n)) : Object.keys(lock.skills);

  for (const id of ids) {
    const e = lock.skills[id];
    if (!e) throw new Error(`"${id}" belum terpasang.`);
    const src = parseSource(e.source);
    if (e.link) continue;
    let prepared;
    try {
      if (src.type === "github") {
        if (/^[0-9a-f]{7,40}$/i.test(src.ref ?? "")) {
          ui.info(`${id}: dipin ke ${src.ref}, dilewati.`);
          continue;
        }
        const sha = await resolveSha(src.owner, src.repo, src.ref ?? "HEAD");
        if (sha === e.sha) {
          ui.info(`${id}: udah terbaru (@${sha.slice(0, 7)})`);
          continue;
        }
        prepared = await prepare(e.source, sha);
      } else {
        prepared = await prepare(e.source);
        if (hashDir(prepared.dir) === e.hash) {
          ui.info(`${id}: nggak ada perubahan`);
          continue;
        }
      }
      const diff = summarizeDiff(path.join(scope.root, e.installedTo[0]), prepared.dir);
      ui.message(`${id}: ${e.sha?.slice(0, 7) ?? "local"} → ${prepared.sha?.slice(0, 7) ?? "local"}\n${diff.slice(0, 20).join("\n")}${diff.length > 20 ? `\n… +${diff.length - 20} file lagi` : ""}${diff.length === 0 ? "(isi file sama, cuma commit beda)" : ""}`);
      let ok = !!opts.yes;
      if (!ok) {
        if (!interactive()) {
          ui.warn(`${id}: ada update, jalanin interaktif atau pakai --yes buat apply.`);
          prepared.cleanup();
          continue;
        }
        ok = guard(await p.confirm({ message: `Apply update ${id}?` }));
      }
      if (!ok) {
        prepared.cleanup();
        continue;
      }
      const r = await installOne(ctx, { id, source: e.source, via: e.via, sha: prepared.sha, prepared });
      if (r.status === "skipped") ui.warn(`${id}: ${r.reason}`);
      else ui.ok(`~ ${id}${lock.skills[id].sha ? ` @${lock.skills[id].sha!.slice(0, 7)}` : ""}`);
    } catch (err) {
      prepared?.cleanup();
      ui.err(`${id}: ${(err as Error).message}`);
      process.exitCode = 1;
    }
  }
  finish(scope, manifest, lock, opts);
}

export async function cmdList(opts: Opts): Promise<void> {
  const dim = (t: string) => `[2m${t}[0m`;
  const red = (t: string) => `[31m${t}[0m`;
  const bold = (t: string) => `[1m${t}[0m`;
  const white = (t: string) => `[37m${t}[0m`;
  const yellow = (t: string) => `[33m${t}[0m`;

  if (opts.available) {
    const catalog = await openCatalog();
    for (const r of catalog.registries) {
      const skills = Object.entries(r.data.skills);
      const presets = catalog.allPresets().filter((h) => h.reg === r);
      const skillPad = Math.max(0, ...skills.map(([id]) => id.length));
      const presetPad = Math.max(0, ...presets.map((h) => h.id.length));

      console.log("");
      console.log(`  ${bold(red(`[${r.name}]`))} ${dim(r.source)}`);
      console.log(`  ${dim("·".repeat(60))}`);

      console.log(`  ${bold(red("Skills"))} ${dim(`(${skills.length})`)}`);
      const groups = groupByCategory(skills, ([, s]) => s.category);
      for (const g of groups) {
        console.log(`    ${yellow(`${g.label} (${g.items.length})`)}`);
        for (const [id, s] of g.items) {
          const lic = s.license ? dim(` [${s.license}]`) : "";
          const desc = s.description ? dim(`  ${s.description}`) : "";
          console.log(`      ${white(id.padEnd(skillPad))}${lic}${desc}`);
        }
        console.log("");
      }

      console.log(`  ${bold(red("Presets"))} ${dim(`(${presets.length})`)}`);
      for (const h of presets) {
        const desc = h.preset.description ? dim(`  ${h.preset.description}`) : "";
        console.log(`    ${white(h.id.padEnd(presetPad))}${desc}`);
      }
      console.log("");
    }

    console.log(`  ${bold(yellow("Punya skill keren? Atau nemu skill bagus di tempat lain?"))}`);
    console.log(`  ${dim("Kirim ke repo ini biar orang lain juga bisa pakai:")}`);
    console.log(`  ${bold(white("https://github.com/itsflaid/SkillStarter"))}`);
    console.log("");
    return;
  }

  const scope = getScope(!!opts.global);
  const lock = readLock(scope);
  const manifest = readManifest(scope);
  const entries = Object.entries(lock.skills);
  if (!manifest && entries.length === 0) {
    console.log("Belum ada skill terpasang. Coba: skillstarter init");
    return;
  }
  if (manifest) {
    console.log("");
    console.log(`  ${bold(red("Agent"))}   ${manifest.agents.join(", ")}`);
    if (manifest.presets.length) console.log(`  ${bold(red("Preset"))}  ${manifest.presets.join(", ")}`);
    console.log("");
  }
  if (entries.length === 0) {
    console.log(`  ${dim("(belum ada skill)")}`);
    return;
  }
  for (const [id, e] of entries) {
    const ver = e.sha ? `@${e.sha.slice(0, 7)}` : e.link ? "link" : "local";
    console.log(`  ${white(id)} ${dim(ver)} ${dim(`[${e.via.join(", ")}]`)}`);
    console.log(`    ${dim("->")} ${e.installedTo.join(", ")}`);
  }
  console.log("");
}

export async function cmdRegistry(action: string, args: string[]): Promise<void> {
  const cfg = loadConfig();
  if (action === "list") {
    for (const r of cfg.registries) console.log(`${r.name}  ${r.source}`);
    return;
  }
  if (action === "add") {
    const [name, source] = args;
    if (!name || !source) throw new Error("Pakai: skillstarter registry add <nama> <source>");
    if (!idRe.test(name)) throw new Error("Nama registry cuma boleh huruf/angka/. _ -");
    if (cfg.registries.some((r) => r.name === name)) throw new Error(`Registry "${name}" udah ada.`);
    const src = /^(github:|local:|https?:\/\/)/.test(source) ? source : normalizeSource(source);
    const loaded = await loadRegistry(name, src); // validasi dulu
    cfg.registries.push({ name, source: src });
    saveConfig(cfg);
    ui.ok(`Registry "${name}" ditambah (${Object.keys(loaded.data.skills).length} skill, ${Object.keys(loaded.data.presets).length} preset).`);
    return;
  }
  if (action === "remove") {
    const [name] = args;
    if (!cfg.registries.some((r) => r.name === name)) throw new Error(`Registry "${name}" nggak ada.`);
    cfg.registries = cfg.registries.filter((r) => r.name !== name);
    saveConfig(cfg);
    ui.ok(`Registry "${name}" dihapus.`);
    return;
  }
  throw new Error('Aksi registry: add | list | remove');
}

export async function cmdPublish(dir: string, opts: Opts): Promise<void> {
  const abs = path.resolve(dir);
  assertSkillDir(abs);
  const meta = readSkillMeta(abs);
  if (!meta.name || !meta.description) throw new Error("SKILL.md harus punya frontmatter name + description.");
  const id = path.basename(abs);
  if (!idRe.test(id)) throw new Error(`Nama folder "${id}" nggak valid buat id skill.`);
  const regFile = path.resolve(opts.registry ?? "registry.json");
  const rel = path.relative(path.dirname(regFile), abs).split(path.sep).join("/");
  if (!rel || rel.startsWith("..")) throw new Error("Folder skill harus ada di dalam folder registry.json (supaya source relatifnya valid).");

  const raw = readJson<Record<string, unknown>>(regFile) ?? { version: 1, skills: {}, presets: {} };
  RegistrySchema.parse(raw);
  const skills = (raw.skills ??= {}) as Record<string, unknown>;
  const existed = id in skills;
  const prev = existed && typeof skills[id] === "object" && skills[id] ? (skills[id] as Record<string, unknown>) : {};
  skills[id] = { ...prev, source: `./${rel}`, description: meta.description };
  writeJson(regFile, raw);
  ui.ok(`${existed ? "Diperbarui" : "Ditambah"}: ${id} → ${regFile}`);
  ui.info("Tinggal git add, commit, push. Skill orang lain bisa dipasang lewat: skillstarter registry add <nama> github:<owner>/<repo>");
}

