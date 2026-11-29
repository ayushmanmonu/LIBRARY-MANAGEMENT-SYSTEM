// Self-contained ISO/IEC 18004 QR Code Generator (Versions 1-10, Byte Mode, Error Correction M)
// Works 100% offline with zero external dependencies for Rabindranath Tagore Library

const QRCodeLib = (function () {
  // GF(256) lookup tables with primitive polynomial 0x11D
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(data.length + ecLen);
    res.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 1; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Version 1..10 specs for Error Correction Level M:
  // [version, totalCodewords, g1Blocks, g1DataCw, g2Blocks, g2DataCw, ecCwPerBlock, alignCoords]
  const VERSION_SPECS = [
    null,
    [1, 26, 1, 16, 0, 0, 10, []],
    [2, 44, 1, 28, 0, 0, 16, [6, 18]],
    [3, 70, 1, 44, 0, 0, 26, [6, 22]],
    [4, 100, 2, 32, 0, 0, 18, [6, 26]],
    [5, 134, 2, 43, 0, 0, 24, [6, 30]],
    [6, 172, 4, 27, 0, 0, 16, [6, 34]],
    [7, 196, 4, 31, 0, 0, 18, [6, 22, 38]],
    [8, 242, 2, 38, 2, 39, 22, [6, 24, 42]],
    [9, 292, 3, 36, 2, 37, 22, [6, 26, 46]],
    [10, 346, 4, 43, 1, 44, 26, [6, 28, 50]]
  ];

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) {
        bytes.push(c);
      } else if (c < 0x800) {
        bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return bytes;
  }

  function selectVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const spec = VERSION_SPECS[v];
      const totalDataCw = spec[2] * spec[3] + spec[4] * spec[5];
      const headerBits = 4 + (v < 10 ? 8 : 16);
      const maxBytes = Math.floor((totalDataCw * 8 - headerBits) / 8);
      if (byteLen <= maxBytes) return v;
    }
    return 10;
  }

  function buildDataCodewords(bytes, version) {
    const spec = VERSION_SPECS[version];
    const totalDataCw = spec[2] * spec[3] + spec[4] * spec[5];
    const headerBits = 4 + (version < 10 ? 8 : 16);
    const maxBytes = Math.floor((totalDataCw * 8 - headerBits) / 8);
    const clamped = bytes.length > maxBytes ? bytes.slice(0, maxBytes) : bytes;

    const bits = [];
    function pushBits(val, count) {
      for (let i = count - 1; i >= 0; i--) {
        bits.push((val >> i) & 1);
      }
    }

    pushBits(0b0100, 4); // Byte mode
    pushBits(clamped.length, version < 10 ? 8 : 16);
    for (let i = 0; i < clamped.length; i++) {
      pushBits(clamped[i], 8);
    }

    const totalBits = totalDataCw * 8;
    const terminator = Math.min(4, totalBits - bits.length);
    for (let i = 0; i < terminator; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }

    let padIdx = 0;
    const padBytes = [0xec, 0x11];
    while (codewords.length < totalDataCw) {
      codewords.push(padBytes[padIdx % 2]);
      padIdx++;
    }
    return codewords;
  }

  function interleaveBlocks(dataCw, version) {
    const [, , g1Count, g1Len, g2Count, g2Len, ecLen] = VERSION_SPECS[version];
    const blocks = [];
    let offset = 0;

    for (let i = 0; i < g1Count; i++) {
      const slice = dataCw.slice(offset, offset + g1Len);
      blocks.push({ data: slice, ec: rsEncode(slice, ecLen) });
      offset += g1Len;
    }
    for (let i = 0; i < g2Count; i++) {
      const slice = dataCw.slice(offset, offset + g2Len);
      blocks.push({ data: slice, ec: rsEncode(slice, ecLen) });
      offset += g2Len;
    }

    const finalBytes = [];
    const maxDataLen = Math.max(g1Len, g2Len);
    for (let col = 0; col < maxDataLen; col++) {
      for (let b = 0; b < blocks.length; b++) {
        if (col < blocks[b].data.length) finalBytes.push(blocks[b].data[col]);
      }
    }
    for (let col = 0; col < ecLen; col++) {
      for (let b = 0; b < blocks.length; b++) {
        finalBytes.push(blocks[b].ec[col]);
      }
    }

    const bits = [];
    for (let i = 0; i < finalBytes.length; i++) {
      for (let bit = 7; bit >= 0; bit--) {
        bits.push((finalBytes[i] >> bit) & 1);
      }
    }
    return bits;
  }

  function computeFormatBits(mask) {
    // EC Level M = 00
    const data = mask & 0x7; // (0 << 3) | mask
    let rem = data << 10;
    for (let i = 4; i >= 0; i--) {
      if ((rem >> (i + 10)) & 1) {
        rem ^= 0x537 << i;
      }
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function computeVersionBits(version) {
    let rem = version << 12;
    for (let i = 5; i >= 0; i--) {
      if ((rem >> (i + 12)) & 1) {
        rem ^= 0x1f25 << i;
      }
    }
    return (version << 12) | rem;
  }

  function createMatrix(version, bitStream) {
    const size = 17 + version * 4;
    const modules = Array.from({ length: size }, () => new Array(size).fill(false));
    const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

    function setFunc(r, c, val) {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        modules[r][c] = !!val;
        isFunc[r][c] = true;
      }
    }

    function drawFinder(top, left) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = top + dr;
          const c = left + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const isBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
          const isDark =
            !isBorder &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, isDark);
        }
      }
    }

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const coords = VERSION_SPECS[version][7];
    for (let i = 0; i < coords.length; i++) {
      for (let j = 0; j < coords.length; j++) {
        const cr = coords[i];
        const cc = coords[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(cr + dr, cc + dc, dist === 0 || dist === 2);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info strips
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = size - 8; i < size; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
    }
    for (let i = size - 7; i < size; i++) {
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    setFunc(4 * version + 9, 8, true);

    // Version info for v >= 7
    if (version >= 7) {
      const vBits = computeVersionBits(version);
      for (let k = 0; k < 18; k++) {
        const bit = ((vBits >> k) & 1) === 1;
        const a = Math.floor(k / 3);
        const b = size - 11 + (k % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    // Data bit zig-zag placement
    let bitIdx = 0;
    let upward = true;
    for (let rightCol = size - 1; rightCol >= 1; rightCol -= 2) {
      if (rightCol === 6) rightCol = 5;
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let d = 0; d < 2; d++) {
          const c = rightCol - d;
          if (!isFunc[r][c]) {
            modules[r][c] = bitIdx < bitStream.length ? bitStream[bitIdx] === 1 : false;
            bitIdx++;
          }
        }
      }
      upward = !upward;
    }

    return { size, modules, isFunc };
  }

  function maskCondition(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function applyFormat(grid, size, mask) {
    const fmt = computeFormatBits(mask);
    // Bit 14..0 around top-left
    const tlCoords = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const val = ((fmt >> (14 - i)) & 1) === 1;
      grid[tlCoords[i][0]][tlCoords[i][1]] = val;
      if (i < 7) {
        grid[size - 1 - i][8] = val;
      } else {
        grid[8][size - 15 + i] = val;
      }
    }
  }

  function evaluatePenalty(grid, size) {
    let penalty = 0;

    // Rule 1: 5+ consecutive same-color modules in row/col
    for (let r = 0; r < size; r++) {
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (grid[r][c] === grid[r][c - 1]) {
          runLen++;
          if (runLen === 5) penalty += 3;
          else if (runLen > 5) penalty += 1;
        } else {
          runLen = 1;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (grid[r][c] === grid[r - 1][c]) {
          runLen++;
          if (runLen === 5) penalty += 3;
          else if (runLen > 5) penalty += 1;
        } else {
          runLen = 1;
        }
      }
    }

    // Rule 2: 2x2 blocks of same color
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = grid[r][c];
        if (grid[r][c + 1] === v && grid[r + 1][c] === v && grid[r + 1][c + 1] === v) {
          penalty += 3;
        }
      }
    }

    // Rule 3: 1:1:3:1:1 finder-like ratio with 4-white margin
    function checkFinderPattern(arr) {
      let count = 0;
      for (let i = 0; i <= arr.length - 11; i++) {
        if (
          !arr[i] && !arr[i + 1] && !arr[i + 2] && !arr[i + 3] &&
          arr[i + 4] && !arr[i + 5] && arr[i + 6] && arr[i + 7] && arr[i + 8] && !arr[i + 9] && arr[i + 10]
        ) {
          count++;
        }
        if (
          arr[i] && !arr[i + 1] && arr[i + 2] && arr[i + 3] && arr[i + 4] && !arr[i + 5] && arr[i + 6] &&
          !arr[i + 7] && !arr[i + 8] && !arr[i + 9] && !arr[i + 10]
        ) {
          count++;
        }
      }
      return count * 40;
    }

    for (let r = 0; r < size; r++) {
      penalty += checkFinderPattern(grid[r]);
    }
    for (let c = 0; c < size; c++) {
      const colArr = [];
      for (let r = 0; r < size; r++) colArr.push(grid[r][c]);
      penalty += checkFinderPattern(colArr);
    }

    // Rule 4: Dark/light balance
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) dark++;
      }
    }
    const pct = (dark * 100) / (size * size);
    const prev5 = Math.abs(Math.floor(pct / 5) * 5 - 50) / 5;
    const next5 = Math.abs(Math.ceil(pct / 5) * 5 - 50) / 5;
    penalty += Math.min(prev5, next5) * 10;

    return penalty;
  }

  function encode(text) {
    const bytes = utf8Bytes(String(text || ""));
    const version = selectVersion(bytes.length);
    const dataCw = buildDataCodewords(bytes, version);
    const bitStream = interleaveBlocks(dataCw, version);
    const { size, modules, isFunc } = createMatrix(version, bitStream);

    let bestGrid = null;
    let bestScore = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = modules.map((row, r) =>
        row.map((val, c) => (!isFunc[r][c] && maskCondition(mask, r, c) ? !val : val))
      );
      applyFormat(candidate, size, mask);
      const score = evaluatePenalty(candidate, size);
      if (score < bestScore) {
        bestScore = score;
        bestGrid = candidate;
      }
    }

    return { size, version, modules: bestGrid };
  }

  function toSVG(text, opts = {}) {
    const { size, modules } = encode(text);
    const quiet = opts.quiet !== undefined ? opts.quiet : 3;
    const total = size + quiet * 2;
    const px = opts.pixelSize || 160;
    const darkColor = opts.darkColor || "#0f172a";
    const lightColor = opts.lightColor || "#ffffff";
    const className = opts.className ? ` class="${opts.className}"` : "";

    let pathData = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) {
          pathData += `M${c + quiet},${r + quiet}h1v1h-1z`;
        }
      }
    }

    return `<svg${className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${lightColor}"/><path d="${pathData}" fill="${darkColor}"/></svg>`;
  }

  function downloadPNG(text, filename = "book-qr.png", outputPx = 420) {
    const { size, modules } = encode(text);
    const quiet = 4;
    const total = size + quiet * 2;
    const scale = Math.max(4, Math.floor(outputPx / total));
    const canvas = document.createElement("canvas");
    canvas.width = total * scale;
    canvas.height = total * scale;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#0f172a";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (modules[r][c]) {
          ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
        }
      }
    }

    const link = document.createElement("a");
    link.download = filename;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return { encode, toSVG, downloadPNG };
})();
