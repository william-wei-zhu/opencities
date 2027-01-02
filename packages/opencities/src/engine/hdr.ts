/**
 * A layer brighter than white behind the map, so that glints can shine brighter than the rest of the screen.
 * It is one small WebGPU canvas with extended range, drawn once, so it costs nothing while it stands.
 * It comes only when the display reports high dynamic range and the browser really draws extended colors.
 * Otherwise glints stay capped at white. See glint-shader.ts.
 */
export type Plate = { show(on: boolean): void; dispose(): void };

// Only what is used here, because WebGPU isn't in every version of TypeScript's lists.
type Pass = { end(): void };
type Device = {
  createCommandEncoder(): { beginRenderPass(o: object): Pass; finish(): unknown };
  queue: { submit(list: unknown[]): void; onSubmittedWorkDone(): Promise<unknown> };
  lost: Promise<unknown>; destroy(): void;
};
type Gpu = { requestAdapter(o: object): Promise<{ requestDevice(): Promise<Device> } | null> };
type Context = { configure(o: object): void; unconfigure(): void; getConfiguration?(): { toneMapping?: { mode?: string } } | null; getCurrentTexture(): { createView(): unknown } };

/** About 1.9 times the brightness of white, as in the demo of examples/hdr-glints. */
const BRIGHT = 1.86;

/** Puts the layer behind `map`, inside `box`. `lost` is called once if the layer stops working, after it was taken away. */
export async function plateBehind(box: HTMLElement, map: HTMLElement, lost: () => void): Promise<Plate | null> {
  const range = matchMedia("(dynamic-range: high)");
  const gpu = (navigator as unknown as { gpu?: Gpu }).gpu;
  const adapter = await gpu?.requestAdapter({ powerPreference: "low-power" }).catch(() => null);
  if (!adapter || !range.matches) return null;
  const device = await adapter.requestDevice().catch(() => null);
  if (!device) return null;
  const node = document.createElement("canvas");
  node.width = node.height = 16;
  node.setAttribute("aria-hidden", "true");
  node.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;visibility:hidden";
  const ctx = node.getContext("webgpu") as unknown as Context | null;
  let done = false;
  const dispose = () => {
    if (done) return;
    done = true;
    range.removeEventListener("change", changed);
    try { ctx?.unconfigure(); } catch {}
    device.destroy();
    node.remove();
  };
  const fail = () => { if (done) return; dispose(); lost(); };
  const changed = () => { if (!range.matches) fail(); };
  try {
    if (!ctx) throw Error("No WebGPU canvas");
    ctx.configure({ device, format: "rgba16float", colorSpace: "srgb", toneMapping: { mode: "extended" }, alphaMode: "opaque" });
    if (ctx.getConfiguration?.()?.toneMapping?.mode !== "extended") throw Error("Extended range unavailable");
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: { r: BRIGHT, g: BRIGHT, b: BRIGHT, a: 1 } }] });
    pass.end();
    device.queue.submit([encoder.finish()]);
    await device.queue.onSubmittedWorkDone();
    if (!range.matches || !box.isConnected) throw Error("Display changed");
  } catch {
    dispose();
    return null;
  }
  device.lost.then(fail);
  range.addEventListener("change", changed);
  // The map draws over the layer.
  map.style.position = "relative";
  box.prepend(node);
  let shown = false;
  return {
    show(on) {
      if (done || on === shown) return;
      shown = on;
      node.style.visibility = on ? "visible" : "hidden";
    },
    dispose,
  };
}
