#!/usr/bin/env node
import { Command } from "commander";
import { cmdAdd, cmdInit, cmdList, cmdPublish, cmdRegistry, cmdRemove, cmdSync, cmdUpdate, cmdUse, type Opts } from "./commands.js";
import { styledHelp } from "./help.js";
import { banner, ui } from "./ui.js";

const program = new Command();

banner();
program.configureHelp({ formatHelp: styledHelp });

function run<A extends unknown[]>(fn: (...args: A) => Promise<void>) {
  return async (...args: A) => {
    try {
      await fn(...args);
    } catch (e) {
      ui.err((e as Error).message);
      process.exit(1);
    }
  };
}

program
  .name("skillstarter")
  .description("Package manager buat skill agent: skill mentah + preset, otomatis terpasang ke projek.")
  .version("0.1.0");

const common = (c: Command) =>
  c
    .option("-g, --global", "pasang ke folder global (home), bukan projek ini")
    .option("-a, --agent <list>", "agent tujuan, pisah koma: claude-code,opencode,codex,agents,dir:<path>")
    .option("--force", "timpa/hapus walau folder bukan hasil skillstarter atau udah dimodif")
    .option("--no-agents-md", "jangan sentuh AGENTS.md");

program
  .command("init")
  .description("setup interaktif: pilih agent, preset, dan skill")
  .option("-a, --agent <list>", "agent tujuan, pisah koma")
  .option("--preset <list>", "preset, pisah koma (non-interaktif)")
  .option("--skill <list>", "skill, pisah koma (non-interaktif)")
  .option("-y, --yes", "tanpa prompt")
  .option("--no-agents-md", "jangan sentuh AGENTS.md")
  .action(run((o: Opts) => cmdInit(o)));

common(
  program
    .command("add [skills...]")
    .description("pasang skill mentah (nama di registry, atau github:owner/repo/path[@ref])")
    .option("--from <source>", "source langsung, misal owner/repo/skills/foo")
    .option("--link", "symlink ke folder local: (buat skill yang lagi digarap)"),
).action(run((skills: string[], o: Opts) => cmdAdd(skills, o)));

common(program.command("use [presets...]").description("pasang preset (kumpulan skill)")).action(run((presets: string[], o: Opts) => cmdUse(presets, o)));

common(program.command("remove <names...>").alias("rm").description("hapus skill atau preset (cuma yang tercatat di lockfile)")).action(
  run((names: string[], o: Opts) => cmdRemove(names, o)),
);

common(program.command("sync").description("pasang ulang sesuai skills.json + lockfile (buat device lain / CI)")).action(run((o: Opts) => cmdSync(o)));

common(program.command("update [skills...]").description("cek versi baru, tampilkan diff, baru apply").option("-y, --yes", "apply tanpa konfirmasi")).action(
  run((skills: string[], o: Opts) => cmdUpdate(skills, o)),
);

program
  .command("list")
  .alias("ls")
  .description("lihat skill terpasang (atau --available buat isi registry)")
  .option("-g, --global", "lihat yang global")
  .option("--available", "tampilkan skill & preset di registry")
  .action(run((o: Opts) => cmdList(o)));

const reg = program.command("registry").description("kelola sumber katalog");
reg.command("list").action(run(() => cmdRegistry("list", [])));
reg.command("add <name> <source>").description("contoh: registry add kawan github:kawan/skills").action(run((n: string, s: string) => cmdRegistry("add", [n, s])));
reg.command("remove <name>").action(run((n: string) => cmdRegistry("remove", [n])));

program
  .command("publish <dir>")
  .description("daftarin folder skill ke registry.json lokal (lalu tinggal git push)")
  .option("--registry <file>", "path registry.json (default: ./registry.json)")
  .action(run((dir: string, o: Opts) => cmdPublish(dir, o)));

program.parseAsync().catch((e) => {
  ui.err((e as Error).message);
  process.exit(1);
});
