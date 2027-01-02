import type { Joint } from "./pet-shape.ts";

// How the jokes of the pets count time. Everything follows from it, so a joke looks the same each time. `time` always runs, for breathing and blinking, and `t` counts the seconds of the joke. It is null while the animal only waits.
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), part = (t: number, a: number, b: number) => clamp((t - a) / (b - a)), ease = (x: number) => x * x * (3 - 2 * x), TAU = Math.PI * 2;
export const wobble = (t: number, from: number, fast: number, soft: number) => (t < from ? 0 : Math.sin((t - from) * fast) * Math.exp(-(t - from) * soft)), during = (t: number, a: number, b: number, soft = 0.12) => ease(part(t, a, a + soft)) * (1 - ease(part(t, b - soft, b)));
/** A jump: 0 on the ground and 1 at its highest. */
export const arc = (t: number, a: number, b: number) => { const k = part(t, a, b); return 4 * k * (1 - k); };
export const squash = (o: Joint, k: number) => o.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5);
