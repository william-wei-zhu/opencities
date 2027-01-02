/** How far its legs swing to each side, and which part of a step its feet are on the ground, from a walk (0) to a run (1). The shader in beast-paint.ts uses the same numbers. */
export const SWING = [0.42, 0.66], DOWN = [0.62, 0.34];
/** Meters that an animal comes forward in one step of all its legs, so its feet don't slide. */
export function stride(hip: number, run: number) { const mix = ([a, b]: number[]) => a + (b - a) * run; return (2 * Math.sin(mix(SWING)) * hip) / mix(DOWN); }
