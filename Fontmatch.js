/* Đoán phông chữ của bản scan: vẽ lại từng từ bằng mỗi phông rồi so hình ảnh.
   Chạy hoàn toàn trên máy, không gửi ảnh đi đâu. */
const FontMatch = (() => {
  const H = 32; // chiều cao chuẩn để so sánh
  const work = document.createElement('canvas');
  const wctx = work.getContext('2d', { willReadFrequently: true });

  // Đổi vùng ảnh thành "độ đậm mực" 0..1 và cắt sát nét chữ
  function ink(ctx, x, y, w, h) {
    x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y));
    w = Math.max(1, Math.min(ctx.canvas.width - x, Math.ceil(w))); h = Math.max(1, Math.min(ctx.canvas.height - y, Math.ceil(h)));
    const d = ctx.getImageData(x, y, w, h).data;
    const lum = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) lum[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
    const sorted = Float32Array.from(lum).sort();
    const bg = sorted[Math.floor(sorted.length * 0.7)]; // nền chiếm phần lớn khung
    const darkText = bg - sorted[0] >= sorted[sorted.length - 1] - bg;
    const range = Math.max(30, darkText ? bg - sorted[Math.floor(sorted.length * 0.02)] : sorted[Math.floor(sorted.length * 0.98)] - bg);
    const out = new Float32Array(w * h), cols = new Uint16Array(w), rows = new Uint16Array(h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const v = Math.min(1, Math.max(0, (darkText ? bg - lum[j * w + i] : lum[j * w + i] - bg) / range));
      out[j * w + i] = v;
      if (v > 0.45) { cols[i]++; rows[j]++; }
    }
    // bỏ hàng/cột chỉ có 1 điểm (thường là nhiễu)
    const x0 = cols.findIndex(n => n > 1), x1 = cols.findLastIndex(n => n > 1);
    const y0 = rows.findIndex(n => n > 1), y1 = rows.findLastIndex(n => n > 1);
    if (x0 < 0 || y0 < 0) return null;
    return { data: out, stride: w, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  // Co giãn vùng mực về kích thước chung
  function resize(a, W) {
    const out = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      let sum = 0;
      for (const dy of [0.25, 0.75]) for (const dx of [0.25, 0.75]) {
        const sx = a.x + Math.floor((i + dx) * a.w / W), sy = a.y + Math.floor((j + dy) * a.h / H);
        sum += a.data[sy * a.stride + sx];
      }
      out[j * W + i] = sum / 4;
    }
    return out;
  }

  function correlation(a, b) {
    let ma = 0, mb = 0;
    for (let i = 0; i < a.length; i++) { ma += a[i]; mb += b[i]; }
    ma /= a.length; mb /= b.length;
    let ab = 0, aa = 0, bb = 0;
    for (let i = 0; i < a.length; i++) { const x = a[i] - ma, y = b[i] - mb; ab += x * y; aa += x * x; bb += y * y; }
    return ab / (Math.sqrt(aa * bb) || 1);
  }

  const css = (font, bold, size) => `${bold ? 700 : 400} ${size}px 'ed-${font}'`;

  function render(text, font, bold, size) {
    wctx.font = css(font, bold, size);
    work.width = Math.ceil(wctx.measureText(text).width + size); work.height = Math.ceil(size * 2);
    wctx.fillStyle = '#fff'; wctx.fillRect(0, 0, work.width, work.height);
    wctx.fillStyle = '#000'; wctx.font = css(font, bold, size); wctx.fontKerning = 'none';
    wctx.textBaseline = 'alphabetic'; wctx.fillText(text, size / 2, size * 1.35);
    return ink(wctx, 0, 0, work.width, work.height);
  }

  // Trả về điểm giống nhau của một dòng với từng phông ("khoá|đậm")
  function scoreLine(canvas, words, candidates) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const picked = words.filter(w => w.confidence > 60 && /[\p{L}\p{N}]{2}/u.test(w.text))
      .sort((a, b) => b.text.length - a.text.length).slice(0, 3);
    const total = {};
    let chars = 0;
    for (const word of picked) {
      const b = word.bbox, scan = ink(ctx, b.x0 - 2, b.y0 - 2, b.x1 - b.x0 + 4, b.y1 - b.y0 + 4);
      if (!scan || scan.h < 8) continue;
      const W = Math.max(8, Math.min(640, Math.round(H * scan.w / scan.h))), target = resize(scan, W);
      const text = word.text.normalize('NFC'), weight = text.length;
      const size = Math.min(120, Math.max(24, scan.h));
      for (const c of candidates) {
        const r = render(text, c.font, c.bold, size);
        if (!r) continue;
        // hình dạng nét + tỉ lệ rộng/cao
        const score = correlation(target, resize(r, W)) - 0.6 * Math.abs(Math.log((r.w / r.h) / (scan.w / scan.h)));
        const key = c.font + '|' + (c.bold ? 1 : 0);
        total[key] = (total[key] || 0) + score * weight;
      }
      chars += weight;
    }
    for (const key in total) total[key] /= chars;
    return { scores: total, chars };
  }

  const best = scores => Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0];

  // results: mỗi phần tử ứng với một dòng. Dòng quá ngắn thì theo phông chiếm đa số của trang.
  function decide(results) {
    const votes = {};
    for (const r of results) {
      const key = best(r.scores);
      if (key) { const f = key.split('|')[0]; votes[f] = (votes[f] || 0) + r.chars; }
    }
    const main = best(votes) || 'sans';
    return results.map(r => {
      let key = best(r.scores);
      if (!key) return { font: main, bold: false };
      let [font, bold] = key.split('|');
      const usual = (r.scores[main + '|0'] ?? -9) >= (r.scores[main + '|1'] ?? -9) ? 0 : 1;
      // ít chữ, hoặc phông đa số gần như giống bằng: giữ cho cả trang đồng nhất
      if (r.chars < 6 || r.scores[key] - r.scores[main + '|' + usual] < 0.02) [font, bold] = [main, usual];
      return { font, bold: !!+bold };
    });
  }

  return { scoreLine, decide };
})();
