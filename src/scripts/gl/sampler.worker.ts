// Samples points over Ayush's models off the main thread, so the page stays responsive.
// Input: per model, a list of meshes (vertices, triangle indices, matrix into model space, colour).
// Output: per model, `count` points spread by surface area, with a colour per point.

type MeshIn = { pos: Float32Array; index: Uint32Array | Uint16Array | null; m: number[]; color: [number, number, number] };
type Job = { models: MeshIn[][]; count: number };

function sampleModel(meshes: MeshIn[], count: number) {
  // Transform every vertex into model space once.
  const tris: { p: Float32Array; idx: ArrayLike<number> | null; n: number; color: [number, number, number] }[] = [];
  let triTotal = 0;
  for (const mesh of meshes) {
    const e = mesh.m, src = mesh.pos, p = new Float32Array(src.length);
    for (let i = 0; i < src.length; i += 3) {
      const x = src[i], y = src[i + 1], z = src[i + 2];
      const w = e[3] * x + e[7] * y + e[11] * z + e[15] || 1;
      p[i] = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w;
      p[i + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w;
      p[i + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14]) / w;
    }
    const n = (mesh.index ? mesh.index.length : src.length / 3) / 3;
    tris.push({ p, idx: mesh.index, n, color: mesh.color });
    triTotal += n;
  }
  // Cumulative area over every triangle of every mesh.
  const cum = new Float64Array(triTotal), owner = new Uint16Array(triTotal), local = new Uint32Array(triTotal);
  let k = 0, acc = 0;
  tris.forEach((t, mi) => {
    for (let i = 0; i < t.n; i++, k++) {
      const a = (t.idx ? t.idx[i * 3] : i * 3) * 3, b = (t.idx ? t.idx[i * 3 + 1] : i * 3 + 1) * 3, c = (t.idx ? t.idx[i * 3 + 2] : i * 3 + 2) * 3;
      const ux = t.p[b] - t.p[a], uy = t.p[b + 1] - t.p[a + 1], uz = t.p[b + 2] - t.p[a + 2];
      const vx = t.p[c] - t.p[a], vy = t.p[c + 1] - t.p[a + 1], vz = t.p[c + 2] - t.p[a + 2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      acc += Math.sqrt(cx * cx + cy * cy + cz * cz) * 0.5;
      cum[k] = acc; owner[k] = mi; local[k] = i;
    }
  });
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  for (let j = 0; j < count; j++) {
    const r = Math.random() * acc;
    let lo = 0, hi = triTotal - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
    const t = tris[owner[lo]], i = local[lo];
    const a = (t.idx ? t.idx[i * 3] : i * 3) * 3, b = (t.idx ? t.idx[i * 3 + 1] : i * 3 + 1) * 3, c = (t.idx ? t.idx[i * 3 + 2] : i * 3 + 2) * 3;
    let u = Math.random(), v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    for (let d = 0; d < 3; d++) pos[j * 3 + d] = t.p[a + d] * w + t.p[b + d] * u + t.p[c + d] * v;
    col.set(t.color, j * 3);
  }
  return { pos, col };
}

self.onmessage = (e: MessageEvent<Job>) => {
  const shapes = e.data.models.map((m) => sampleModel(m, e.data.count));
  (self as unknown as Worker).postMessage(shapes, shapes.flatMap((s) => [s.pos.buffer, s.col.buffer]));
};
