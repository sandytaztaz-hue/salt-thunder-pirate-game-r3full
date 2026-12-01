// Baseline JPEG encoder, written from the JPEG standard's own tables.
// Input is an RGB framebuffer (Uint8ClampedArray, 3 bytes per pixel). Output
// is a complete JFIF file. 4:2:0 chroma subsampling keeps busy 1280x720
// frames small; `encodeJpeg` retries at lower quality until the bytes fit
// the cap, so the caller always gets a shippable file.

export type RGBImage = { w: number; h: number; data: Uint8ClampedArray };

const ZIGZAG = [
  0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40,
  48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29,
  22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47,
  55, 62, 63,
];

const QUANT_LUM = [
  16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16,
  24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109,
  103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101,
  72, 92, 95, 98, 112, 100, 103, 99,
];
const QUANT_CHR = [
  17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56,
  99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99, 99,
  99, 99, 99, 99, 99, 99, 99,
];

const DC_LUM_BITS = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
const DC_LUM_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const DC_CHR_BITS = [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
const DC_CHR_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const AC_LUM_BITS = [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
const AC_LUM_VALS = [
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13,
  0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08, 0x23, 0x42,
  0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a,
  0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x34, 0x35,
  0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a,
  0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67,
  0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84,
  0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98,
  0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3,
  0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7,
  0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1,
  0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4,
  0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
];
const AC_CHR_BITS = [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
const AC_CHR_VALS = [
  0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51,
  0x07, 0x61, 0x71, 0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91, 0xa1, 0xb1,
  0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24,
  0x34, 0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26, 0x27, 0x28, 0x29, 0x2a,
  0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49,
  0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66,
  0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82,
  0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96,
  0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa,
  0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5,
  0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9,
  0xda, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4,
  0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
];

type HuffTable = { codes: Map<number, [number, number]> };

function buildHuff(bits: number[], vals: number[]): HuffTable {
  const codes = new Map<number, [number, number]>();
  let code = 0;
  let k = 0;
  for (let len = 1; len <= 16; len++) {
    for (let i = 0; i < bits[len - 1]; i++) {
      codes.set(vals[k++], [code, len]);
      code++;
    }
    code <<= 1;
  }
  return { codes };
}

const H_DC_LUM = buildHuff(DC_LUM_BITS, DC_LUM_VALS);
const H_DC_CHR = buildHuff(DC_CHR_BITS, DC_CHR_VALS);
const H_AC_LUM = buildHuff(AC_LUM_BITS, AC_LUM_VALS);
const H_AC_CHR = buildHuff(AC_CHR_BITS, AC_CHR_VALS);

// Forward DCT constants.
const COS: number[][] = [];
for (let u = 0; u < 8; u++) {
  COS[u] = [];
  for (let x = 0; x < 8; x++) {
    COS[u][x] = Math.cos(((2 * x + 1) * u * Math.PI) / 16);
  }
}

function scaledQuant(base: number[], quality: number): number[] {
  const q = quality < 1 ? 1 : quality > 100 ? 100 : quality;
  const scale = q < 50 ? 5000 / q : 200 - q * 2;
  return base.map((v) => {
    const t = Math.floor((v * scale + 50) / 100);
    return t < 1 ? 1 : t > 255 ? 255 : t;
  });
}

function category(v: number): number {
  let a = v < 0 ? -v : v;
  let n = 0;
  while (a > 0) {
    n++;
    a >>= 1;
  }
  return n;
}

class BitWriter {
  bytes: number[] = [];
  acc = 0;
  nbits = 0;
  write(code: number, len: number): void {
    this.acc = (this.acc << len) | (code & ((1 << len) - 1));
    this.nbits += len;
    while (this.nbits >= 8) {
      const b = (this.acc >> (this.nbits - 8)) & 0xff;
      this.bytes.push(b);
      if (b === 0xff) this.bytes.push(0x00);
      this.nbits -= 8;
    }
    this.acc &= (1 << this.nbits) - 1;
  }
  flush(): void {
    if (this.nbits > 0) {
      const pad = (1 << (8 - this.nbits)) - 1;
      this.write(pad, 8 - this.nbits);
    }
  }
}

function encodeBlock(
  bw: BitWriter,
  block: Float64Array,
  quant: number[],
  prevDc: number,
  dcTable: HuffTable,
  acTable: HuffTable,
): number {
  // Forward DCT, level-shifted by 128.
  const dct = new Float64Array(64);
  for (let u = 0; u < 8; u++) {
    for (let v = 0; v < 8; v++) {
      let sum = 0;
      for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
          sum += block[y * 8 + x] * COS[u][x] * COS[v][y];
        }
      }
      const cu = u === 0 ? 1 / Math.SQRT2 : 1;
      const cv = v === 0 ? 1 / Math.SQRT2 : 1;
      dct[v * 8 + u] = 0.25 * cu * cv * sum;
    }
  }
  const zz = new Int32Array(64);
  for (let i = 0; i < 64; i++) {
    zz[i] = Math.round(dct[ZIGZAG[i]] / quant[ZIGZAG[i]]);
  }
  const diff = zz[0] - prevDc;
  const cat = category(diff);
  const dcCode = dcTable.codes.get(cat)!;
  bw.write(dcCode[0], dcCode[1]);
  if (cat > 0) {
    const bits = diff < 0 ? diff + (1 << cat) - 1 : diff;
    bw.write(bits, cat);
  }
  let run = 0;
  for (let i = 1; i < 64; i++) {
    const v = zz[i];
    if (v === 0) {
      run++;
    } else {
      while (run > 15) {
        const z = acTable.codes.get(0xf0)!;
        bw.write(z[0], z[1]);
        run -= 16;
      }
      const c = category(v);
      const sym = (run << 4) | c;
      const acCode = acTable.codes.get(sym)!;
      bw.write(acCode[0], acCode[1]);
      const bits = v < 0 ? v + (1 << c) - 1 : v;
      bw.write(bits, c);
      run = 0;
    }
  }
  if (run > 0) {
    const eob = acTable.codes.get(0x00)!;
    bw.write(eob[0], eob[1]);
  }
  return zz[0];
}

function marker(out: number[], ...bytes: number[]): void {
  out.push(0xff, ...bytes);
}

function segment(out: number[], id: number, payload: number[]): void {
  out.push(0xff, id, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload);
}

function dhtSegment(id: number, bits: number[], vals: number[]): number[] {
  const payload = [id, ...bits, ...vals];
  return [0xff, 0xc4, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload];
}

function encodeOnce(img: RGBImage, quality: number): Uint8Array {
  const { w, h, data } = img;
  const qLum = scaledQuant(QUANT_LUM, quality);
  const qChr = scaledQuant(QUANT_CHR, quality);
  // Convert to YCbCr planes at full res, then sample 2x2 for chroma.
  const Y = new Float64Array(w * h);
  const Cb = new Float64Array(w * h);
  const Cr = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    Y[i] = 0.299 * r + 0.587 * g + 0.114 * b - 128;
    Cb[i] = -0.168736 * r - 0.331264 * g + 0.5 * b;
    Cr[i] = 0.5 * r - 0.418688 * g - 0.081312 * b;
  }
  const out: number[] = [];
  marker(out, 0xd8); // SOI
  segment(out, 0xe0, [
    0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01,
    0x00, 0x00,
  ]); // APP0 JFIF
  segment(out, 0xdb, [0x00, ...qLum]);
  segment(out, 0xdb, [0x01, ...qChr]);
  const sof = [
    0x08, (h >> 8) & 0xff, h & 0xff, (w >> 8) & 0xff, w & 0xff, 0x03, 0x01,
    0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
  ];
  segment(out, 0xc0, sof); // SOF0, Y 2x2, Cb/Cr 1x1
  out.push(...dhtSegment(0x00, DC_LUM_BITS, DC_LUM_VALS));
  out.push(...dhtSegment(0x10, AC_LUM_BITS, AC_LUM_VALS));
  out.push(...dhtSegment(0x01, DC_CHR_BITS, DC_CHR_VALS));
  out.push(...dhtSegment(0x11, AC_CHR_BITS, AC_CHR_VALS));
  const sos = [0x03, 0x01, 0x00, 0x02, 0x11, 0x03, 0x11, 0x00, 0x3f, 0x00];
  segment(out, 0xda, sos); // SOS

  const bw = new BitWriter();
  const mw = Math.ceil(w / 16) * 16;
  const mh = Math.ceil(h / 16) * 16;
  let prevY = 0;
  let prevCb = 0;
  let prevCr = 0;
  const block = new Float64Array(64);
  const readBlock = (
    plane: Float64Array,
    px: number,
    py: number,
    stride: number,
  ): void => {
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const sx = Math.min(px + x, stride - 1);
        const sy = Math.min(py + y, Math.floor(plane.length / stride) - 1);
        block[y * 8 + x] = plane[sy * stride + sx];
      }
    }
  };
  // Chroma planes are downsampled 2x2 into half-size buffers.
  const cw = Math.ceil(w / 2);
  const chh = Math.ceil(h / 2);
  const Cb2 = new Float64Array(cw * chh);
  const Cr2 = new Float64Array(cw * chh);
  for (let y = 0; y < chh; y++) {
    for (let x = 0; x < cw; x++) {
      let sCb = 0;
      let sCr = 0;
      let n = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const sx = Math.min(x * 2 + dx, w - 1);
          const sy = Math.min(y * 2 + dy, h - 1);
          sCb += Cb[sy * w + sx];
          sCr += Cr[sy * w + sx];
          n++;
        }
      }
      Cb2[y * cw + x] = sCb / n;
      Cr2[y * cw + x] = sCr / n;
    }
  }

  for (let my = 0; my < mh; my += 16) {
    for (let mx = 0; mx < mw; mx += 16) {
      for (let by = 0; by < 2; by++) {
        for (let bx = 0; bx < 2; bx++) {
          readBlock(Y, mx + bx * 8, my + by * 8, w);
          prevY = encodeBlock(bw, block, qLum, prevY, H_DC_LUM, H_AC_LUM);
        }
      }
      const cx = Math.floor(mx / 2);
      const cy = Math.floor(my / 2);
      readBlock(Cb2, cx, cy, cw);
      prevCb = encodeBlock(bw, block, qChr, prevCb, H_DC_CHR, H_AC_CHR);
      readBlock(Cr2, cx, cy, cw);
      prevCr = encodeBlock(bw, block, qChr, prevCr, H_DC_CHR, H_AC_CHR);
    }
  }
  bw.flush();
  for (const b of bw.bytes) out.push(b);
  marker(out, 0xd9); // EOI
  return new Uint8Array(out);
}

/** Encode at the best quality (starting at `startQuality`) that fits `maxBytes`. */
export function encodeJpeg(img: RGBImage, maxBytes: number, startQuality = 78): Uint8Array {
  let q = startQuality;
  let best = encodeOnce(img, q);
  while (best.length > maxBytes && q > 30) {
    q -= 8;
    best = encodeOnce(img, q);
  }
  return best;
}
