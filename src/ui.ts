import * as p from "@clack/prompts";

export const interactive = () => Boolean(process.stdin.isTTY && process.stdout.isTTY);

export function banner() {
  const red = "\x1b[31m";
  const reset = "\x1b[0m";
  const art = [
    "",
    "███████╗██╗  ██╗██╗██╗     ██╗     ███████╗████████╗ █████╗ ██████╗ ████████╗███████╗██████╗ ",
    "██╔════╝██║ ██╔╝██║██║     ██║     ██╔════╝╚══██╔══╝██╔══██╗██╔══██╗╚══██╔══╝██╔════╝██╔══██╗",
    "███████╗█████╔╝ ██║██║     ██║     ███████╗   ██║   ███████║██████╔╝   ██║   █████╗  ██████╔╝",
    "╚════██║██╔═██╗ ██║██║     ██║     ╚════██║   ██║   ██╔══██║██╔══██╗   ██║   ██╔══╝  ██╔══██╗",
    "███████║██║  ██╗██║███████╗███████╗███████║   ██║   ██║  ██║██║  ██║   ██║   ███████╗██║  ██║",
    "╚══════╝╚═╝  ╚═╝╚═╝╚══════╝╚══════╝╚══════╝   ╚═╝   ╚═╝  ╚═╝╚═╝  ╚═╝   ╚═╝   ╚══════╝╚═╝  ╚═╝",
    "",
  ].join("\n");
  console.log(`${red}${art}${reset}`);
}

export const ui = {
  intro: (m: string) => p.intro(m),
  outro: (m: string) => p.outro(m),
  info: (m: string) => p.log.info(m),
  ok: (m: string) => p.log.success(m),
  warn: (m: string) => p.log.warn(m),
  err: (m: string) => p.log.error(m),
  step: (m: string) => p.log.step(m),
  message: (m: string) => p.log.message(m),
};

export function guard<T>(v: T | symbol): T {
  if (p.isCancel(v)) {
    p.cancel("Dibatalin.");
    process.exit(130);
  }
  return v as T;
}

export { p };
