import { spawn, spawnSync } from "node:child_process";
import { statfsSync } from "node:fs";
import { createInterface } from "node:readline";

export function onAC() {
  const power = spawnSync("/usr/bin/pmset", ["-g", "batt"], { encoding: "utf8", timeout: 5000 });
  return power.status === 0 && power.stdout.startsWith("Now drawing from 'AC Power'");
}

export const workerRoot = "/Library/OpenCitiesSpeed", minimumFree = 8e9;

export function blocked(config, has) {
  if (has("offline")) return "Offline";
  if (!has("checked")) return "Not verified";
  if (config?.poll !== true || config.role !== "standing" || config.machine !== "mac-mini" || !has("incumbent"))
    return "Standby until shared claims are available";
}

export function ready(config, has, power = onAC, disk = statfsSync) {
  if (blocked(config, has) || !power()) return false;
  const { bavail, bsize } = disk(workerRoot);
  return bavail * bsize >= minimumFree;
}

function watch(interrupt) {
  const child = spawn("/usr/bin/pmset", ["-g", "pslog"], { stdio: ["ignore", "pipe", "inherit"] });
  const events = createInterface({ input: child.stdout });
  events.on("line", (line) => {
    if (line.startsWith("Now drawing from") && !line.includes("'AC Power'")) interrupt();
  });
  child.once("error", interrupt).once("exit", interrupt);
  return () => {
    events.close();
    child.off("exit", interrupt);
    child.kill();
  };
}

export async function measure(run, stop, power = onAC, monitor = watch) {
  if (!power()) return null;
  let interrupted = false;
  const cancel = monitor(() => {
    if (!interrupted) { interrupted = true; stop(); }
  });
  try {
    const result = await run();
    return interrupted || !power() ? null : result;
  } finally { cancel(); }
}
