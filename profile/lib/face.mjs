import sharp from 'sharp';

/** Photo -> 40x40 grid of levels (0 = empty, 1..7 = shade), for light and dark mode. */
export async function buildFace({ file, crop, N = 40 }) {
  const meta = await sharp(file).rotate().metadata();
  const W = meta.width, H = meta.height;
  const size = Math.round(crop.size * W);
  const left = Math.max(0, Math.min(W - size, Math.round(crop.x * W)));
  const top = Math.max(0, Math.min(H - size, Math.round(crop.y * H)));
  const { data } = await sharp(file)
    .rotate()
    .extract({ left, top, width: size, height: size })
    .resize(N * 6, N * 6, { fit: 'fill' })
    .greyscale()
    .clahe({ width: 40, height: 40, maxSlope: 5 })
    .resize(N, N, { fit: 'fill', kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // local contrast boost (unsharp mask with a wide box blur) so eyes, nose and mouth stand out
  const px = Array.from(data);
  const R = 3;
  const boosted = px.map((v, i) => {
    const r = Math.floor(i / N), c = i % N;
    let s = 0, k = 0;
    for (let dr = -R; dr <= R; dr++) for (let dc = -R; dc <= R; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < N && cc >= 0 && cc < N) { s += px[rr * N + cc]; k++; }
    }
    return v + 1.8 * (v - s / k);
  });
  const inside = [];
  const vals = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const dx = ((c + 0.5) / N - 0.5) / 0.41;
    const dy = ((r + 0.5) / N - 0.5) / 0.53;
    const ins = dx * dx + dy * dy <= 1;
    inside.push(ins);
    if (ins) vals.push(boosted[r * N + c]);
  }
  vals.sort((a, b) => a - b);
  // histogram equalisation inside the mask: every shade gets used, so features stay readable
  const norm = (v) => {
    let a = 0, b = vals.length;
    while (a < b) { const m = (a + b) >> 1; if (vals[m] < v) a = m + 1; else b = m; }
    const rank = a / (vals.length - 1);
    const lin = Math.max(0, Math.min(1, (v - vals[Math.floor(vals.length * 0.02)]) / (vals[Math.floor(vals.length * 0.98)] - vals[Math.floor(vals.length * 0.02)] || 1)));
    return 0.5 * rank + 0.5 * lin;
  };

  const light = [], dark = [];
  boosted.forEach((v, i) => {
    if (!inside[i]) { light.push(0); dark.push(0); return; }
    const n = norm(v);
    // light mode: dark pixels = strongest shade; dark mode flipped: bright pixels = strongest shade
    light.push(Math.min(7, 1 + Math.floor((1 - n) * 7)));
    dark.push(Math.min(7, 1 + Math.floor(n * 7)));
  });
  return { light, dark, N };
}
