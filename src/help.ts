import { type Command, Help } from "commander";

const esc = "\x1b[";
const red = (t: string) => `${esc}31m${t}${esc}0m`;
const bold = (t: string) => `${esc}1m${t}${esc}0m`;
const white = (t: string) => `${esc}37m${t}${esc}0m`;
const dim = (t: string) => `${esc}2m${t}${esc}0m`;

const baseFormatHelp = Help.prototype.formatHelp;
const sectionHeaders = new Set(["Arguments:", "Options:", "Global Options:", "Commands:"]);

/**
 * Bungkus formatHelp bawaan Commander, lalu beri warna:
 * - header section: merah bold
 * - nama command/option: putih
 * - deskripsi: dim
 */
export function styledHelp(cmd: Command, helper: Help): string {
  const text = baseFormatHelp.call(helper, cmd, helper);
  const termWidth = helper.padWidth(cmd, helper);
  const descColumn = 2 + termWidth + 2;

  return text
    .split("\n")
    .map((line) => {
      const trimmed = line.trimEnd();
      if (trimmed === "") return line;
      if (line.startsWith("Usage:")) return `${bold(red("Usage:"))}${line.slice("Usage:".length)}`;
      if (sectionHeaders.has(trimmed)) return bold(red(trimmed));
      if (line.startsWith("  ")) {
        const term = line.slice(0, descColumn);
        const desc = line.slice(descColumn);
        const styledTerm = term.trim() ? white(term) : term;
        return desc ? `${styledTerm}${dim(desc)}` : styledTerm;
      }
      return dim(line);
    })
    .join("\n");
}
