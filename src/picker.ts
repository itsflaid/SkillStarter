import type { Catalog, SkillHit } from "./registry.js";

export interface PickResult {
  skills: string[];
  presets: string[];
}

type Key = "up" | "down" | "left" | "right" | "enter" | "space" | "esc" | "ctrlc" | "other";

function parseKey(buf: Buffer): Key {
  const s = buf.toString("utf8");
  if (s === "\x03") return "ctrlc";
  if (s === "\r" || s === "\n" || s === "\r\n") return "enter";
  if (s === " ") return "space";
  if (s === "\x1b[A" || s === "\x1bOA") return "up";
  if (s === "\x1b[B" || s === "\x1bOB") return "down";
  if (s === "\x1b[C" || s === "\x1bOC") return "right";
  if (s === "\x1b[D" || s === "\x1bOD") return "left";
  if (s === "\x1b" || s === "\x1b\x1b") return "esc";
  // Windows sometimes sends double-esc or raw esc prefix; treat lone esc
  if (s.length === 1 && s.charCodeAt(0) === 27) return "esc";
  return "other";
}

const esc = "\x1b[";
const hide = () => process.stdout.write(`${esc}?25l`);
const show = () => process.stdout.write(`${esc}?25h`);
const clearLines = (n: number) => {
  if (n <= 0) return;
  // move to start of current line, clear down
  process.stdout.write(`\r${esc}${n}A`); // move up n
};
const ERASE_DOWN = `${esc}J`;

const dim = (t: string) => `${esc}2m${t}${esc}0m`;
const bold = (t: string) => `${esc}1m${t}${esc}0m`;
const red = (t: string) => `${esc}31m${t}${esc}0m`;
const yellow = (t: string) => `${esc}33m${t}${esc}0m`;
const cyan = (t: string) => `${esc}36m${t}${esc}0m`;
const green = (t: string) => `${esc}32m${t}${esc}0m`;
const white = (t: string) => `${esc}37m${t}${esc}0m`;

interface Item {
  label: string;
  hint?: string;
  value: string;
  kind: "nav" | "toggle" | "action";
  checked?: boolean;
  badge?: string;
}

function render(lines: string[], prevLineCount: number): number {
  // move cursor up to start of previous render
  let out = "";
  if (prevLineCount > 0) {
    out += `\r${esc}${prevLineCount}A`;
  }
  out += ERASE_DOWN;
  out += lines.join("\n") + "\n";
  process.stdout.write(out);
  return lines.length;
}

function readKey(): Promise<Key> {
  return new Promise((resolve) => {
    const onData = (buf: Buffer) => {
      const s = buf.toString("utf8");
      // lone ESC: could be start of sequence. If it's exactly ESC, wait a tiny bit.
      if (s === "\x1b") {
        // wait briefly for sequence continuation
        const timer = setTimeout(() => {
          process.stdin.off("data", onData2);
          resolve("esc");
        }, 40);
        const onData2 = (buf2: Buffer) => {
          clearTimeout(timer);
          process.stdin.off("data", onData2);
          // combine
          resolve(parseKey(Buffer.concat([buf, buf2])));
        };
        process.stdin.on("data", onData2);
        return;
      }
      resolve(parseKey(buf));
    };
    process.stdin.once("data", onData);
  });
}

async function menuLoop(opts: {
  title: string;
  subtitle?: string;
  items: () => Item[];
  hint: string;
  onEnter: (index: number) => Promise<"stay" | "back" | "done" | "quit">;
  onSpace?: (index: number) => Promise<void>;
  onEsc: () => Promise<"stay" | "back" | "done" | "quit">;
  initialIndex?: number;
}): Promise<"back" | "done" | "quit"> {
  let idx = Math.min(opts.initialIndex ?? 0, Math.max(0, opts.items().length - 1));
  let prev = 0;
  while (true) {
    const items = opts.items();
    if (items.length === 0) {
      const lines = [bold(opts.title), dim("(kosong)"), "", dim(opts.hint)];
      prev = render(lines, prev);
      const k = await readKey();
      if (k === "ctrlc") return "quit";
      if (k === "esc" || k === "left" || k === "enter") {
        const r = await opts.onEsc();
        if (r !== "stay") return r;
      }
      continue;
    }
    if (idx >= items.length) idx = items.length - 1;
    if (idx < 0) idx = 0;
    const lines: string[] = [];
    lines.push(`${bold(red("skillstarter"))} ${dim("·")} ${bold(opts.title)}`);
    if (opts.subtitle) lines.push(dim(opts.subtitle));
    lines.push("");
    items.forEach((it, i) => {
      const cursor = i === idx ? cyan("❯") : " ";
      let icon = " ";
      if (it.kind === "toggle") icon = it.checked ? green("◼") : dim("◻");
      else if (it.kind === "nav") icon = dim("›");
      else if (it.kind === "action") icon = cyan("›");
      const label = i === idx ? white(bold(it.label)) : white(it.label);
      const hint = it.hint ? dim(`  ${it.hint}`) : "";
      const badge = it.badge ? ` ${yellow(it.badge)}` : "";
      lines.push(`  ${cursor} ${icon} ${label}${badge}${hint}`);
    });
    lines.push("");
    lines.push(dim(`  ${opts.hint}`));
    prev = render(lines, prev);

    const k = await readKey();
    if (k === "ctrlc") return "quit";
    if (k === "up") idx = (idx - 1 + items.length) % items.length;
    else if (k === "down") idx = (idx + 1) % items.length;
    else if (k === "space") {
      if (opts.onSpace) await opts.onSpace(idx);
    }
    else if (k === "right") {
      // alias: right = toggle if toggle item, else enter
      const it = items[idx];
      if (it.kind === "toggle" && opts.onSpace) await opts.onSpace(idx);
      else {
        const r = await opts.onEnter(idx);
        if (r !== "stay") { if (r === "quit") return r; if (r === "done") return r; if (r === "back") return r; }
      }
    }
    else if (k === "enter") {
      const r = await opts.onEnter(idx);
      if (r === "back" || r === "done" || r === "quit") return r;
      // stay
    }
    else if (k === "esc" || k === "left") {
      const r = await opts.onEsc();
      if (r === "back" || r === "done" || r === "quit") return r;
    }
  }
}

const CATEGORY_LABELS: Record<string, string> = {
  frontend: "Frontend & Desain",
  backend: "Backend & Database",
  security: "Keamanan",
  audit: "Review & Audit",
  workflow: "Git & Workflow",
};
const CATEGORY_ORDER = ["frontend", "backend", "security", "audit", "workflow"];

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

export async function pickInteractive(catalog: Catalog): Promise<PickResult | null> {
  const allSkills = catalog.allSkills();
  const allPresets = catalog.allPresets();
  const groups = groupByCategory(allSkills, (h) => h.entry.category);

  const selectedSkills = new Set<string>();
  const selectedPresets = new Set<string>();

  const skillRef = (h: SkillHit) => (catalog.isAmbiguous(h.id) ? `${h.reg.name}/${h.id}` : h.id);
  const presetRef = (h: { reg: { name: string }; id: string }) => `${h.reg.name}/${h.id}`;

  if (!process.stdin.isTTY || !process.stdout.isTTY) return null;

  process.stdin.setRawMode(true);
  process.stdin.resume();
  hide();

  let result: PickResult | null = null;
  let finished = false;

  try {
    while (!finished) {
      const total = selectedSkills.size + selectedPresets.size;
      const r = await menuLoop({
        title: "Pilih yang mau dipasang",
        subtitle: "Pilih skill/preset, lalu Pasang.",
        items: () => [
          { label: "Skill", hint: `${allSkills.length} skill, ${groups.length} kategori`, value: "skill", kind: "nav", badge: selectedSkills.size ? `(${selectedSkills.size} dipilih)` : undefined },
          { label: "Preset", hint: `${allPresets.length} preset`, value: "preset", kind: "nav", badge: selectedPresets.size ? `(${selectedPresets.size} dipilih)` : undefined },
          { label: `Pasang (${total} dipilih)`, hint: total ? "konfirmasi & pasang" : "pilih dulu minimal satu", value: "done", kind: "action" },
        ],
        hint: "↑/↓ pindah  Enter masuk/pasang  Esc keluar",
        onEnter: async (index) => {
          if (index === 0) {
            await skillsFlow();
            return "stay";
          }
          if (index === 1) {
            await presetsFlow();
            return "stay";
          }
          // done
          const totalNow = selectedSkills.size + selectedPresets.size;
          if (totalNow === 0) return "stay";
          result = { skills: [...selectedSkills], presets: [...selectedPresets] };
          finished = true;
          return "done";
        },
        onEsc: async () => {
          result = null;
          finished = true;
          return "quit";
        },
      });
      if (r === "quit") { result = null; finished = true; }
    }
  } finally {
    show();
    process.stdin.setRawMode(false);
    process.stdin.pause();
    // move past the rendered block
    process.stdout.write("\n");
  }

  async function skillsFlow() {
    let done = false;
    while (!done) {
      const r = await menuLoop({
        title: "Skill",
        subtitle: "Pilih kategori untuk lihat skill. Pilihanmu tetap tersimpan.",
        items: () => groups.map((g) => {
          const picked = g.items.filter((h) => selectedSkills.has(skillRef(h))).length;
          return {
            label: g.label,
            hint: `${g.items.length} skill`,
            value: g.key,
            kind: "nav" as const,
            badge: picked ? `(${picked} dipilih)` : undefined,
          };
        }),
        hint: "↑/↓ pindah  Enter masuk  Esc kembali",
        onEnter: async (index) => {
          await skillListFlow(groups[index]);
          return "stay";
        },
        onEsc: async () => { done = true; return "back"; },
      });
      if (r === "back" || r === "quit" || r === "done") done = true;
      if (r === "quit") { result = null; finished = true; }
    }
  }

  async function skillListFlow(group: { key: string; label: string; items: SkillHit[] }) {
    let done = false;
    while (!done) {
      const r = await menuLoop({
        title: `Skill / ${group.label}`,
        subtitle: "Space untuk centang/lepas. Enter untuk konfirmasi.",
        items: () => group.items.map((h) => {
          const ref = skillRef(h);
          return {
            label: h.id,
            hint: h.entry.description,
            value: ref,
            kind: "toggle" as const,
            checked: selectedSkills.has(ref),
          };
        }),
        hint: "↑/↓ pindah  Space pilih  Enter konfirmasi  Esc kembali",
        onSpace: async (index) => {
          const ref = skillRef(group.items[index]);
          if (selectedSkills.has(ref)) selectedSkills.delete(ref);
          else selectedSkills.add(ref);
        },
        onEnter: async () => { done = true; return "back"; },
        onEsc: async () => { done = true; return "back"; },
      });
      if (r === "back" || r === "quit" || r === "done") done = true;
      if (r === "quit") { result = null; finished = true; }
    }
  }

  async function presetsFlow() {
    let done = false;
    while (!done) {
      const r = await menuLoop({
        title: "Preset",
        subtitle: "Space untuk centang/lepas. Enter untuk konfirmasi.",
        items: () => allPresets.map((h) => {
          const ref = presetRef(h);
          return {
            label: `${h.reg.name}/${h.id}`,
            hint: h.preset.description,
            value: ref,
            kind: "toggle" as const,
            checked: selectedPresets.has(ref),
          };
        }),
        hint: "↑/↓ pindah  Space pilih  Enter konfirmasi  Esc kembali",
        onSpace: async (index) => {
          const ref = presetRef(allPresets[index]);
          if (selectedPresets.has(ref)) selectedPresets.delete(ref);
          else selectedPresets.add(ref);
        },
        onEnter: async () => { done = true; return "back"; },
        onEsc: async () => { done = true; return "back"; },
      });
      if (r === "back" || r === "quit" || r === "done") done = true;
      if (r === "quit") { result = null; finished = true; }
    }
  }

  return result;
}
