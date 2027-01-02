// The fourth row of each affine matrix is always [0, 0, 0, 1].
export function mirror() {
  const records = [], byBody = new Map();
  function bind(kind, name, color, mesh, slot, body, variant, scale) {
    const existing = byBody.get(body);
    if (existing) { existing.slot = slot; return; }
    const descriptor = { id: records.length + 1, kind, key: `${kind}:${name}`, color };
    if (variant !== undefined) descriptor.variant = String(variant);
    const record = { descriptor, mesh, slot, body, scale, visible: false };
    records.push(record);
    if (body) byBody.set(body, record);
  }
  const moving = [];
  let initialized = false;
  function frame(previous, time) {
    const list = initialized ? moving : records;
    const data = new ArrayBuffer(list.length * 52), ids = new Uint32Array(data), values = new Float32Array(data);
    let n = 0;
    const spawn = [], despawn = [];
    for (const r of list) {
      if (!initialized && r.body) moving.push(r);
      const { descriptor, mesh, slot } = r;
      const a = mesh.instanceMatrix.array, offset = slot * 16;
      const visible = descriptor.kind !== "train" || r.body.y !== -1e4;
      if (visible !== r.visible) {
        if (visible) spawn.push(descriptor);
        else despawn.push(descriptor.id);
        r.visible = visible;
      }
      if (!visible) continue;
      // Both views share one word cursor; floats start after the ID.
      ids[n++] = descriptor.id;
      for (let column = 0; column < 4; column++) {
        const i = offset + column * 4, scale = r.scale?.[column] ?? 1;
        values[n++] = a[i] * scale; values[n++] = a[i + 1] * scale; values[n++] = a[i + 2] * scale;
      }
    }
    initialized = true;
    return { version: 1, ready: true, previous, time, spawn, despawn, poses: new Uint8Array(data, 0, n * 4) };
  }
  return { bind, frame };
}
