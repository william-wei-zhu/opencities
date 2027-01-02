import { execFileSync } from "node:child_process";

export function tool(paths) {
  // Keep Homebrew's stable symlink, not the Cellar version or the agent's private copy.
  const path = paths.split("\n").find((p) => /^\/[a-zA-Z0-9_./+@-]+\/gh$/.test(p) &&
    !/\/(Caches?|\.cache|Cellar|tmp|temp|var\/folders|\.\.)(\/|$)/i.test(p));
  if (!path) throw new Error("Put a stable gh executable on PATH");
  return path;
}

export function api(path, options = {}, executable = process.env.OC_GH) {
  const result = execFileSync(tool(executable), ["api", "--hostname", "github.com", path, ...(options.input ? ["-X", "POST", "--input", "-"] : [])],
    { encoding: "utf8", maxBuffer: 1 << 28, timeout: 60_000, ...options });
  if (result) return JSON.parse(result);
}
