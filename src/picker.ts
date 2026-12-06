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
  return "other";
}

const esc = "\x1b[";
const hide = () => process.stdout.write(`${esc}?25l`);
const show = () => process.stdout.write(`${esc}?25h`);

const dim = (t: string) => `${esc}2m${t}${esc}0m`;
const bold = (t: string) => `${esc}1m${t}${esc}0m`;
const red = (t: string) => `${esc}31m${t}${esc}0m`;
const yellow = (t: string) => `${esc}33m${t}${esc}0m`;
const white = (t: string) => `${esc}37m${t}${esc}0m`;
const gray = (t: string) => `${esc}90m${t}${esc}0m`;

/** Info kontrol, selalu tampil sama di semua layar. */
const HINT = [
  `${red("●")} ${dim("↑/↓")} pindah`,
  `${red("●")} ${dim("Space")} pilih`,
  `${red("●")} ${dim("Enter")} pasang`,
  `${red("●")} ${dim("Esc")} kembali`,
  `${red("●")} ${dim("Ctrl+C")} batal`,
].join("   ");

interface Item {
  label: string;
  hint?: string;
  value: string;
  kind: "nav" | "toggle" | "action";
  checked?: boolean;
  badge?: string;
}

const BANNER = [
  "███████╗██╗  ██╗██╗██╗     ██╗     ███████╗████████╗ █████╗ ██████╗ ████████╗███████╗██████╗ ",
  "██╔════╝██║ ██╔╝██║██║     ██║     ██╔════╝╚══██╔══╝██╔══██╗██╔══██╗╚══██╔══╝██╔════╝██╔══██╗",
  "███████╗█████╔╝ ██║██║     ██║     ███████╗   ██║   ███████║██████╔╝   ██║   █████╗  ██████╔╝",
  "╚════██║██╔═██╗ ██║██║     ██║     ╚════██║   ██║   ██╔══██║██╔══██╗   ██║   ██╔══╝  ██╔══██╗",
  "███████║██║  ██╗██║███████╗███████╗███████║   ██║   ██║  ██║██║  ██║   ██║   ███████╗██║  ██║",
  "╚══════╝╚═╝  ╚═╝╚═╝╚══════╝╚══════╝╚══════╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝",
];

function render(lines: string[]): void {
  const rows = process.stdout.rows || 30;
  let out = `${esc}H${esc}J`; // home + clear

  out += "\n";
  for (const line of BANNER) out += `  ${red(bold(line))}\n`;
  out += "\n";

  // Semua baris konten; baris terakhir dianggap hint dan diletakkan di bawah layar.
  const hintLine = lines.length > 0 ? lines[lines.length - 1] : "";
  const body = lines.slice(0, -1);
  for (const line of body) out += `  ${line}\n`;

  const contentHeight = 1 + BANNER.length + 1 + body.length;
  const remaining = Math.max(1, rows - contentHeight - 2);
  out += "\n".repeat(remaining);
  out += `  ${hintLine}\n`;

  process.stdout.write(out);
}

/** Tampilkan pesan modal, tunggu satu tombol. */
async function showMessage(text: string): Promise<"ok" | "quit"> {
  const inner = Math.max(46, text.length + 4);
  const bar = `+${"-".repeat(inner)}+`;
  const line = `| ${text.padEnd(inner - 2)} |`;
  let out = `${esc}H${esc}J`;
  out += "\n";
  for (const b of BANNER) out += `  ${red(bold(b))}\n`;
  out += "\n\n";
  out += `  ${red(bar)}\n`;
  out += `  ${red(line)}\n`;
  out += `  ${red(bar)}\n`;
  out += "\n";
  out += `  ${dim("Tekan Enter / Esc untuk kembali.")}\n`;
  process.stdout.write(out);
  const k = await readKey();
  return k === "ctrlc" ? "quit" : "ok";
}

function readKey(): Promise<Key> {
  return new Promise((resolve) => {
    const onData = (buf: Buffer) => {
      const s = buf.toString("utf8");
      // ESC bisa jadi awal escape sequence (panah). Tunggu sebentar.
      if (s === "\x1b") {
        const timer = setTimeout(() => {
          process.stdin.off("data", onData2);
          resolve("esc");
        }, 40);
        const onData2 = (buf2: Buffer) => {
          clearTimeout(timer);
          process.stdin.off("data", onData2);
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
  while (true) {
    const items = opts.items();
    if (items.length === 0) {
      render([bold(opts.title), dim("(kosong)"), "", HINT]);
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
    lines.push(bold(white(opts.title)));
    if (opts.subtitle) lines.push(dim(opts.subtitle));
    lines.push("");
    items.forEach((it, i) => {
      const cursor = i === idx ? red(">") : " ";
      let icon = " ";
      if (it.kind === "toggle") icon = it.checked ? red("■") : dim("□");
      else if (it.kind === "nav") icon = dim(">");
      else if (it.kind === "action") icon = red(">");
      const label = i === idx ? bold(white(it.label)) : it.checked ? red(it.label) : dim(it.label);
      const hint = it.hint ? dim(`  ${it.hint}`) : "";
      const badge = it.badge ? ` ${yellow(it.badge)}` : "";
      lines.push(`${cursor} ${icon} ${label}${badge}${hint}`);
    });
    lines.push("");
    lines.push(HINT);
    render(lines);

    const k = await readKey();
    if (k === "ctrlc") return "quit";
    if (k === "up") idx = (idx - 1 + items.length) % items.length;
    else if (k === "down") idx = (idx + 1) % items.length;
    else if (k === "space") {
      if (opts.onSpace) await opts.onSpace(idx);
    } else if (k === "right") {
      const it = items[idx];
      if (it.kind === "toggle" && opts.onSpace) await opts.onSpace(idx);
      else {
        const r = await opts.onEnter(idx);
        if (r !== "stay") return r;
      }
    } else if (k === "enter") {
      const r = await opts.onEnter(idx);
      if (r === "back" || r === "done" || r === "quit") return r;
    } else if (k === "esc" || k === "left") {
      const r = await opts.onEsc();
      if (r === "back" || r === "done" || r === "quit") return r;
    }
  }
}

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

  const finishWith = () => {
    const total = selectedSkills.size + selectedPresets.size;
    if (total === 0) return false;
    result = { skills: [...selectedSkills], presets: [...selectedPresets] };
    finished = true;
    return true;
  };

  try {
    while (!finished) {
      const total = selectedSkills.size + selectedPresets.size;
      const r = await menuLoop({
        title: "Pilih yang mau dipasang",
        subtitle: "Pilih skill/preset, lalu pasang.",
        items: () => [
          { label: "Skill", hint: `${allSkills.length} skill, ${groups.length} kategori`, value: "skill", kind: "nav", badge: selectedSkills.size ? `(${selectedSkills.size} dipilih)` : undefined },
          { label: "Preset", hint: `${allPresets.length} preset`, value: "preset", kind: "nav", badge: selectedPresets.size ? `(${selectedPresets.size} dipilih)` : undefined },
          { label: `Pasang (${total} dipilih)`, hint: total ? "konfirmasi & pasang" : "pilih dulu minimal satu", value: "done", kind: "action" },
        ],
        hint: "Panah atas/bawah: pindah   Enter: masuk/pasang   Esc: keluar   Ctrl+C: batal",
        onEnter: async (index) => {
          if (index === 0) {
            await skillsFlow();
            return finished ? "done" : "stay";
          }
          if (index === 1) {
            await presetsFlow();
            return finished ? "done" : "stay";
          }
          if (finishWith()) return "done";
          const m = await showMessage("Belum ada yang dipilih. Pilih skill/preset dulu.");
          return m === "quit" ? "quit" : "stay";
        },
        onEsc: async () => {
          result = null;
          finished = true;
          return "quit";
        },
      });
      if (r === "quit") {
        result = null;
        finished = true;
      }
    }
  } finally {
    // bersihkan layar TUI supaya log instalasi muncul dari atas
    process.stdout.write(`${esc}H${esc}J`);
    show();
    process.stdin.setRawMode(false);
    process.stdin.pause();
  }

  async function skillsFlow() {
    let done = false;
    while (!done) {
      const r = await menuLoop({
        title: "Skill",
        subtitle: "Pilih kategori untuk lihat skill. Pilihanmu tetap tersimpan.",
        items: () =>
          groups.map((g) => {
            const picked = g.items.filter((h) => selectedSkills.has(skillRef(h))).length;
            return {
              label: g.label,
              hint: `${g.items.length} skill`,
              value: g.key,
              kind: "nav" as const,
              badge: picked ? `(${picked} dipilih)` : undefined,
            };
          }),
        hint: "Panah atas/bawah: pindah   Enter: masuk   Esc: kembali   Ctrl+C: batal",
        onEnter: async (index) => {
          await skillListFlow(groups[index]);
          if (finished) {
            done = true;
            return "done";
          }
          return "stay";
        },
        onEsc: async () => {
          done = true;
          return "back";
        },
      });
      if (r === "quit") {
        result = null;
        finished = true;
        done = true;
      } else if (r === "back" || r === "done") done = true;
    }
  }

  async function skillListFlow(group: { key: string; label: string; items: SkillHit[] }) {
    let done = false;
    while (!done) {
      const r = await menuLoop({
        title: `Skill / ${group.label}`,
        subtitle: "Space untuk centang/lepas. Enter untuk pasang sekarang.",
        items: () =>
          group.items.map((h) => {
            const ref = skillRef(h);
            return {
              label: h.id,
              hint: h.entry.description,
              value: ref,
              kind: "toggle" as const,
              checked: selectedSkills.has(ref),
            };
          }),
        hint: "Panah atas/bawah: pindah   Space: pilih   Enter: pasang   Esc: kembali   Ctrl+C: batal",
        onSpace: async (index) => {
          const ref = skillRef(group.items[index]);
          if (selectedSkills.has(ref)) selectedSkills.delete(ref);
          else selectedSkills.add(ref);
        },
        onEnter: async () => {
          // Enter = selesai/pasang. Kalau belum ada pilihan, tampilkan modal.
          if (selectedSkills.size + selectedPresets.size === 0) {
            const m = await showMessage("Belum ada yang dipilih. Tekan Space untuk memilih skill dulu.");
            return m === "quit" ? "quit" : "stay";
          }
          done = true;
          return finishWith() ? "done" : "stay";
        },
        onEsc: async () => {
          done = true;
          return "back";
        },
      });
      if (r === "quit") {
        result = null;
        finished = true;
        done = true;
      } else if (r === "back" || r === "done") done = true;
    }
  }

  async function presetsFlow() {
    let done = false;
    while (!done) {
      const r = await menuLoop({
        title: "Preset",
        subtitle: "Space untuk centang/lepas. Enter untuk pasang sekarang.",
        items: () =>
          allPresets.map((h) => {
            const ref = presetRef(h);
            return {
              label: `${h.reg.name}/${h.id}`,
              hint: h.preset.description,
              value: ref,
              kind: "toggle" as const,
              checked: selectedPresets.has(ref),
            };
          }),
        hint: "Panah atas/bawah: pindah   Space: pilih   Enter: pasang   Esc: kembali   Ctrl+C: batal",
        onSpace: async (index) => {
          const ref = presetRef(allPresets[index]);
          if (selectedPresets.has(ref)) selectedPresets.delete(ref);
          else selectedPresets.add(ref);
        },
        onEnter: async () => {
          if (selectedSkills.size + selectedPresets.size === 0) {
            const m = await showMessage("Belum ada yang dipilih. Tekan Space untuk memilih preset dulu.");
            return m === "quit" ? "quit" : "stay";
          }
          done = true;
          return finishWith() ? "done" : "stay";
        },
        onEsc: async () => {
          done = true;
          return "back";
        },
      });
      if (r === "quit") {
        result = null;
        finished = true;
        done = true;
      } else if (r === "back" || r === "done") done = true;
    }
  }

  return result;
}
