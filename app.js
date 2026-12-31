pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
lucide.createIcons();
const { t } = Prefs;
Prefs.apply();

const $ = id => document.getElementById(id);
const { PDFDocument, rgb, degrees, LineCapStyle } = PDFLib;

// Font có đủ dấu tiếng Việt, cùng độ rộng với Arial / Times / Courier
const FAMILIES = {
  sans:         { label: 'Arial', name: 'Arimo', pkg: 'arimo', ver: '0.4.3', base: 0.9467 },
  serif:        { label: 'Times New Roman', name: 'Tinos', pkg: 'tinos', ver: '0.4.2', base: 0.9374 },
  mono:         { label: 'Courier New', name: 'Cousine', pkg: 'cousine', ver: '0.4.3', base: 0.8661 },
  calibri:      { label: 'Calibri', name: 'Carlito', pkg: 'carlito', ver: '0.4.1', base: 0.9418 },
  roboto:       { label: 'Roboto', name: 'Roboto', pkg: 'roboto', ver: '0.4.3', base: 0.9418 },
  opensans:     { label: 'Open Sans', name: 'OpenSans', pkg: 'open-sans', ver: '0.4.2', base: 0.9879 },
  bevietnam:    { label: 'Be Vietnam Pro', name: 'BeVietnamPro', pkg: 'be-vietnam-pro', ver: '0.4.1', base: 0.9675 },
  montserrat:   { label: 'Montserrat', name: 'Montserrat', pkg: 'montserrat', ver: '0.4.2', base: 0.9585 },
  nunito:       { label: 'Nunito', name: 'Nunito', pkg: 'nunito', ver: '0.4.2', base: 0.929 },
  notoserif:    { label: 'Noto Serif', name: 'NotoSerif', pkg: 'noto-serif', ver: '0.4.2', base: 0.988 },
  merriweather: { label: 'Merriweather', name: 'Merriweather', pkg: 'merriweather', ver: '0.4.2', base: 0.9555 },
  playfair:     { label: 'Playfair Display', name: 'PlayfairDisplay', pkg: 'playfair-display', ver: '0.4.2', base: 1.0155 },
  dancing:      { label: 'Dancing Script (viết tay)', name: 'DancingScript', pkg: 'dancing-script', ver: '0.4.2', base: 0.92, noItalic: true },
};
const fontCache = {};
const isItalic = o => !!o.italic && !FAMILIES[o.font].noItalic;
const variant = o => (o.bold ? '700Bold' : '400Regular') + (isItalic(o) ? '_Italic' : '');
document.getElementById('fontSel').innerHTML = Object.entries(FAMILIES).map(([key, f]) => `<option value="${key}">${key === 'dancing' ? 'Dancing Script' : f.label}</option>`).join('');
function loadFont(o) {
  const f = FAMILIES[o.font], v = variant(o), key = f.pkg + v;
  return fontCache[key] ||= (async () => {
    const res = await fetch(`https://cdn.jsdelivr.net/npm/@expo-google-fonts/${f.pkg}@${f.ver}/${v}/${f.name}_${v}.ttf`);
    if (!res.ok) throw new Error(t('fontFail', { name: f.name }));
    const bytes = await res.arrayBuffer();
    const face = new FontFace('ed-' + o.font, bytes.slice(0), { weight: o.bold ? '700' : '400', style: isItalic(o) ? 'italic' : 'normal' });
    document.fonts.add(await face.load());
    return bytes;
  })().catch(e => { delete fontCache[key]; throw e; });
}

let sources = [];   // các file PDF đã mở: { bytes, doc }
let pages = [];     // { id, src, index, rot, w, h, baseRot }
let objects = [];   // chữ, ô che, ảnh, nét vẽ
const assets = {};  // ảnh (dataURL) theo id
let undoStack = [], redoStack = [];
let mode = 'select', zoom = 1, selected = null, fileName = 'document', uid = 0, dirty = false;
const newId = () => 'o' + (++uid);

/* ---------- Lịch sử ---------- */
const snapshot = () => JSON.stringify({ pages, objects });
function commit() { undoStack.push(snapshot()); if (undoStack.length > 100) undoStack.shift(); redoStack = []; dirty = true; updateButtons(); }
function restore(from, to) {
  if (!from.length) return;
  to.push(snapshot());
  ({ pages, objects } = JSON.parse(from.pop()));
  selected = null; renderAll(); updateButtons();
}
function updateButtons() { $('undoBtn').disabled = !undoStack.length; $('redoBtn').disabled = !redoStack.length; syncBars(); }
// Chỉ hiện thanh định dạng khi đang cần đến
function syncBars() {
  const o = current(), type = o?.type;
  const text = mode === 'text' || type === 'text';
  const colored = text || mode === 'pen' || type === 'pen' || type === 'rect';
  $('styleBar').classList.toggle('hidden', !(colored || o));
  document.querySelectorAll('.text-only').forEach(e => e.classList.toggle('hidden', !text));
  document.querySelector('.color-only').classList.toggle('hidden', !colored);
  document.querySelector('.selected-only').classList.toggle('hidden', !o);
}

/* ---------- Mở file ---------- */
function busy(text) { $('busyText').textContent = text || ''; $('busy').classList.toggle('hidden', !text); $('busy').classList.toggle('flex', !!text); }

async function openFile(file) {
  if (!file) return;
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) return alert(t('notPdf'));
  busy(t('opening'));
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    await PDFDocument.load(bytes); // báo lỗi sớm nếu file bị mã hoá hoặc hỏng
    const doc = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
    const src = sources.length, added = [];
    for (let i = 0; i < doc.numPages; i++) {
      const page = await doc.getPage(i + 1);
      const vp = page.getViewport({ scale: 1 });
      added.push({ id: newId(), src, index: i, rot: 0, w: vp.width, h: vp.height, baseRot: page.rotate });
    }
    const first = !pages.length && !sources.length;
    if (!first) commit();
    sources.push({ bytes, doc });
    pages.push(...added);
    if (first) {
      fileName = file.name.replace(/\.pdf$/i, '');
      $('dropzone').classList.add('hidden'); ['toolbar', 'topActions', 'thumbs'].forEach(id => $(id).classList.remove('hidden'));
      document.body.classList.add('editing');
      $('docName').textContent = file.name;
      zoom = fitZoom(added[0]); // đo sau khi khung soạn thảo đã hiện
      loadFont({ font: 'sans' }).catch(() => {}); // tải trước để bàn phím mở ngay khi chạm
    }
    updateButtons(); renderAll();
  } catch (e) {
    console.error(e);
    alert(/encrypt/i.test(e.message) ? t('encrypted') : t('openFail', { e: e.message }));
  } finally { busy(); }
}

// Vừa khít bề ngang màn hình
const fitZoom = p => Math.min(1.5, (Math.min($('pages').clientWidth, 1100) - 8) / (p.rot % 180 ? p.h : p.w));
let lastWidth = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lastWidth || !pages.length) return; // bàn phím bật/tắt chỉ đổi chiều cao
  lastWidth = innerWidth; zoom = fitZoom(pages[0]); renderAll();
});

/* ---------- Đọc các dòng chữ có sẵn ---------- */
async function extractLines(page, vp) {
  const tc = await page.getTextContent();
  const lines = [];
  for (const it of tc.items) {
    if (!it.str) continue;
    const m = pdfjsLib.Util.transform(vp.transform, it.transform);
    if (Math.abs(m[1]) > 0.01 || m[0] <= 0) continue; // bỏ qua chữ xoay nghiêng
    const size = Math.hypot(m[2], m[3]), x = m[4], y = m[5], w = it.width;
    const last = lines[lines.length - 1];
    const gap = last ? x - (last.x + last.w) : 0;
    if (last && Math.abs(last.y - y) < size * 0.2 && Math.abs(last.size - size) < 0.5 && gap > -size * 0.3 && gap < size && last.fontName === it.fontName) {
      if (gap > size * 0.15 && !/\s$/.test(last.str) && !/^\s/.test(it.str)) last.str += ' ';
      last.str += it.str; last.w = x + w - last.x;
    } else if (it.str.trim()) {
      let real = '';
      try { real = page.commonObjs.get(it.fontName)?.name || ''; } catch (_) {}
      const generic = tc.styles[it.fontName]?.fontFamily || '';
      const hint = real + ' ' + generic;
      lines.push({
        str: it.str, x, y, w, size, fontName: it.fontName,
        font: guessFont(real, generic),
        bold: /bold|black|heavy/i.test(real), italic: /italic|oblique/i.test(real),
      });
    }
  }
  return lines;
}

// Chọn font gần nhất với font gốc dựa vào tên
function guessFont(real, generic) {
  const name = real.replace(/[\s_-]/g, '').toLowerCase();
  const found = ['calibri|carlito:calibri', 'roboto:roboto', 'opensans:opensans', 'bevietnam:bevietnam', 'montserrat:montserrat', 'nunito:nunito',
    'notoserif:notoserif', 'merriweather:merriweather', 'playfair:playfair', 'dancing:dancing']
    .map(s => s.split(':')).find(([pattern]) => new RegExp(pattern).test(name));
  if (found) return found[1];
  if (/courier|mono|consol/.test(name + generic.replace('-', ''))) return 'mono';
  return /times|roman|georgia|cambria|tinos/.test(name) || generic === 'serif' ? 'serif' : 'sans';
}

// Lấy màu nền và màu chữ từ ảnh trang đã render
function sampleColors(canvas, box, k) {
  const x = Math.max(0, Math.floor(box.x * k)), y = Math.max(0, Math.floor(box.y * k));
  const w = Math.max(1, Math.min(canvas.width - x, Math.ceil(box.w * k))), h = Math.max(1, Math.min(canvas.height - y, Math.ceil(box.h * k)));
  const d = canvas.getContext('2d').getImageData(x, y, w, h).data;
  const count = {};
  for (let i = 0; i < w; i++) for (const j of [0, h - 1]) {
    const p = (j * w + i) * 4, key = d[p] + ',' + d[p + 1] + ',' + d[p + 2];
    count[key] = (count[key] || 0) + 1;
  }
  const bg = Object.keys(count).sort((a, b) => count[b] - count[a])[0].split(',').map(Number);
  let fg = bg, best = 0;
  for (let p = 0; p < d.length; p += 4) {
    const dist = Math.abs(d[p] - bg[0]) + Math.abs(d[p + 1] - bg[1]) + Math.abs(d[p + 2] - bg[2]);
    if (dist > best) { best = dist; fg = [d[p], d[p + 1], d[p + 2]]; }
  }
  const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  return { bg: hex(bg), fg: hex(fg) };
}

/* ---------- OCR cho file scan ---------- */
const ocrCache = {}; // kết quả theo "file:trang", không mất khi hoàn tác hay xoay
let ocrWorker, ocrChain = Promise.resolve(), ocrProgress = null;
const ocrPending = new Set();
const ocrKey = p => p.src + ':' + p.index;

function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok;
    s.onerror = () => { s.remove(); fail(new Error(t('ocrLib'))); };
    document.head.appendChild(s);
  });
}
async function getOcrWorker() {
  if (!window.Tesseract) await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  return ocrWorker ||= Tesseract.createWorker(['vie', 'eng'], 1, {
    logger: m => ocrProgress?.(m.status === 'recognizing text' ? 'ocrRun' : 'ocrData', { n: Math.round(m.progress * 100) }),
  }).catch(e => { ocrWorker = null; throw e; });
}

// Trạng thái hiện ngay trên trang, không chặn thao tác khác
function ocrStatus(p, key, params = {}, retry) {
  document.querySelectorAll('.stage').forEach(stage => {
    if (ocrKey(stage.page) !== ocrKey(p)) return;
    const sec = stage.closest('section');
    let b = sec.querySelector('.ocr-status');
    if (!key) return b?.remove();
    if (!b) { b = document.createElement('button'); b.className = 'ocr-status'; sec.insertBefore(b, stage.parentElement); }
    b.dataset.i18n = key; b.dataset.p = JSON.stringify(params); b.textContent = t(key, params); b.disabled = !retry; b.onclick = retry || null;
  });
}

// Xếp hàng để mỗi lúc chỉ nhận dạng một trang (đỡ tốn bộ nhớ trên điện thoại)
function queueOcr(p) {
  if (!p) return;
  const key = ocrKey(p);
  if (ocrPending.has(key)) return ocrStatus(p, 'ocrWait');
  ocrPending.add(key);
  ocrStatus(p, 'ocrWait');
  ocrChain = ocrChain.then(() => runOcr(p)).finally(() => ocrPending.delete(key));
}

// Nhận diện phông của từng dòng (không tính kiểu viết tay và chữ nghiêng)
async function matchFonts(canvas, found, p) {
  ocrStatus(p, 'ocrFontLoad');
  const all = Object.keys(FAMILIES).filter(f => f !== 'dancing').flatMap(font => [{ font, bold: false }, { font, bold: true }]);
  const loaded = await Promise.allSettled(all.map(loadFont));
  const candidates = all.filter((_, i) => loaded[i].status === 'fulfilled');
  const results = [];
  for (let i = 0; i < found.length; i++) {
    ocrStatus(p, 'ocrFont', { n: Math.round(i / found.length * 100) });
    await new Promise(done => setTimeout(done)); // nhường cho giao diện
    results.push(FontMatch.scoreLine(canvas, found[i].words, candidates));
  }
  return FontMatch.decide(results);
}

async function runOcr(p) {
  ocrProgress = (key, params) => ocrStatus(p, key, params);
  ocrProgress('ocrPrep');
  try {
    await loadFont({ font: 'sans' });
    const page = await sources[p.src].doc.getPage(p.index + 1);
    // khoảng 200 DPI, giới hạn để điện thoại không hết bộ nhớ
    const k = Math.min(2.8, 2600 / Math.max(p.w, p.h));
    const vp = page.getViewport({ scale: k });
    const canvas = document.createElement('canvas');
    canvas.width = vp.width; canvas.height = vp.height;
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
    const { data } = await (await getOcrWorker()).recognize(canvas);
    const measure = document.createElement('canvas').getContext('2d');
    const found = data.lines.filter(l => l.confidence > 40 && /[\p{L}\p{N}]/u.test(l.text));
    const fonts = await matchFonts(canvas, found, p);
    const lines = found.map((l, i) => {
      const str = l.text.trim().normalize('NFC'), b = l.bbox;
      const x = b.x0 / k, w = (b.x1 - b.x0) / k, h = (b.y1 - b.y0) / k;
      // cỡ chữ suy ra từ bề ngang dòng, chặn theo chiều cao khung
      const { font, bold } = fonts[i];
      measure.font = `${bold ? 700 : 400} 100px 'ed-${font}'`;
      const size = Math.min(h * 1.3, Math.max(h * 0.7, w / measure.measureText(str).width * 100));
      return { str, x, w, size, y: (l.baseline.y0 + l.baseline.y1) / 2 / k, font, bold, italic: false,
        cover: { x: x - 1, y: b.y0 / k - 1, w: w + 2, h: h + 2 } };
    });
    ocrCache[ocrKey(p)] = lines;
    ocrProgress = null;
    ocrStatus(p, lines.length ? '' : 'ocrNone', {}, lines.length ? null : () => queueOcr(p));
    document.querySelectorAll('.stage').forEach(s => { if (ocrKey(s.page) === ocrKey(p)) paintLines(s); });
  } catch (e) {
    console.error(e);
    ocrProgress = null;
    ocrStatus(p, 'ocrFail', {}, () => queueOcr(p));
  }
}

/* ---------- Hiển thị ---------- */
let observer;
function renderAll() {
  const box = $('pages'), scroll = window.scrollY;
  observer?.disconnect();
  observer = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { observer.unobserve(e.target); renderPage(e.target); }
  }), { rootMargin: '600px' });
  box.innerHTML = '';
  pages.forEach((p, n) => {
    const side = p.rot % 180 !== 0;
    const sec = document.createElement('section');
    const tools = [['up', 'arrow-up', 'up'], ['down', 'arrow-down', 'down'], ['rotate', 'rotate-cw', 'rotate'], ['remove', 'trash-2', 'delPage']];
    sec.innerHTML = `<div class="page-head"><span data-i18n="pageN" data-p='{"n":${n + 1},"total":${pages.length}}'></span>`
      + tools.map(([act, icon, key]) => `<button class="page-btn" data-act="${act}" data-i18n-title="${key}"><i data-lucide="${icon}"></i></button>`).join('') + '</div>';
    Prefs.apply(sec);
    sec.querySelectorAll('[data-act]').forEach(b => b.onclick = () => pageAction(b.dataset.act, n));
    const wrap = document.createElement('div');
    wrap.className = 'wrap';
    wrap.style.width = (side ? p.h : p.w) * zoom + 'px';
    wrap.style.height = (side ? p.w : p.h) * zoom + 'px';
    const stage = document.createElement('div');
    stage.className = 'stage';
    stage.style.cssText = `width:${p.w * zoom}px;height:${p.h * zoom}px;transform:translate(-50%,-50%) rotate(${p.rot}deg)`;
    stage.innerHTML = `<canvas></canvas><div class="layer mode-${mode}"></div>`;
    wrap.appendChild(stage); sec.appendChild(wrap); box.appendChild(sec);
    stage.page = p;
    bindLayer(stage.querySelector('.layer'), p);
    drawObjects(p, stage.querySelector('.layer'));
    observer.observe(stage);
  });
  lucide.createIcons();
  window.scrollTo(0, scroll);
  $('zoomVal').textContent = Math.round(zoom * 100) + '%';
  renderThumbs();
}

/* ---------- Danh sách trang thu nhỏ (máy tính) ---------- */
const thumbCache = {}; // ảnh xem trước của trang gốc
async function thumbImage(p) {
  return thumbCache[ocrKey(p)] ||= (async () => {
    const page = await sources[p.src].doc.getPage(p.index + 1);
    const vp = page.getViewport({ scale: 240 / Math.max(p.w, p.h) });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    return c.toDataURL('image/jpeg', 0.8);
  })();
}

let thumbObserver;
function renderThumbs() {
  thumbObserver?.disconnect();
  thumbObserver = new IntersectionObserver(es => es.forEach(async e => {
    if (!e.isIntersecting) return;
    thumbObserver.unobserve(e.target);
    e.target.querySelector('img').src = await thumbImage(e.target.page);
  }), { root: $('thumbs'), rootMargin: '300px' });
  $('thumbList').replaceChildren(...pages.map((p, n) => {
    const b = document.createElement('button');
    b.className = 'thumb'; b.page = p;
    b.innerHTML = `<span class="frame"><img alt="" style="transform:rotate(${p.rot}deg)"></span><span>${n + 1}</span>`;
    b.onclick = () => document.querySelectorAll('#pages section')[n].scrollIntoView({ behavior: 'smooth', block: 'start' });
    thumbObserver.observe(b);
    return b;
  }));
  markThumb();
}
function markThumb() {
  const p = visiblePage();
  document.querySelectorAll('.thumb').forEach(b => b.classList.toggle('current', b.page.id === p?.id));
}
addEventListener('scroll', () => requestAnimationFrame(markThumb), { passive: true });

async function renderPage(stage) {
  const p = stage.page, page = await sources[p.src].doc.getPage(p.index + 1);
  const k = zoom * Math.min(window.devicePixelRatio || 1, 2);
  const vp = page.getViewport({ scale: k });
  const canvas = stage.querySelector('canvas'), layer = stage.querySelector('.layer');
  canvas.width = vp.width; canvas.height = vp.height;
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
  const textLines = await extractLines(page, page.getViewport({ scale: 1 }));
  stage.textLines = textLines;
  paintLines(stage);
  if (!textLines.length && !ocrCache[ocrKey(p)]) queueOcr(p); // trang scan: tự nhận dạng
}

function paintLines(stage) {
  if (!stage.textLines) return; // trang chưa vẽ xong
  const p = stage.page, canvas = stage.querySelector('canvas'), layer = stage.querySelector('.layer');
  const k = canvas.width / p.w, textLines = stage.textLines;
  // chỉ lấy dòng OCR không đè lên chữ có sẵn
  const lines = textLines.concat((ocrCache[ocrKey(p)] || []).filter(a => !textLines.some(b => Math.abs(a.y - b.y) < b.size * 0.6 && a.x < b.x + b.w && b.x < a.x + a.w)));
  layer.querySelectorAll('.line').forEach(e => e.remove());
  lines.forEach((ln, i) => {
    const key = `${p.id}:${i}`;
    const el = document.createElement('div');
    el.className = 'line'; el.dataset.key = key;
    el.hidden = objects.some(o => o.lineKey === key);
    place(el, ln.cover || { x: ln.x, y: ln.y - ln.size * 0.95, w: ln.w, h: ln.size * 1.25 });
    el.onclick = () => { if (mode === 'select') editLine(p, layer, canvas, k / zoom, ln, key); };
    layer.prepend(el);
  });
}

function place(el, b) { Object.assign(el.style, { left: b.x * zoom + 'px', top: b.y * zoom + 'px', width: b.w * zoom + 'px', height: b.h * zoom + 'px' }); }

async function editLine(p, layer, canvas, ratio, ln, key) {
  const style = { font: ln.font, bold: ln.bold, italic: ln.italic };
  try { await loadFont(style); } catch (e) { return alert(e.message); }
  if (objects.some(o => o.lineKey === key)) return;
  const cover = ln.cover || { x: ln.x - 1, y: ln.y - ln.size * 0.95, w: ln.w + 2, h: ln.size * 1.25 };
  const colors = sampleColors(canvas, cover, zoom * ratio);
  commit();
  const o = { id: newId(), type: 'text', page: p.id, lineKey: key, ...style, text: ln.str, size: Math.round(ln.size * 10) / 10,
    color: colors.fg, x: ln.x, y: ln.y - ln.size * FAMILIES[ln.font].base, cover: { ...cover, color: colors.bg } };
  o.orig = JSON.stringify(o); // để nhận biết người dùng chưa sửa gì
  objects.push(o);
  layer.querySelector(`[data-key="${key}"]`).hidden = true;
  drawObjects(p, layer); select(o); startTyping(o);
}

function drawObjects(p, layer) {
  layer.querySelectorAll('.obj, .cover, svg.ink').forEach(e => e.remove());
  const mine = objects.filter(o => o.page === p.id);
  for (const o of mine) if (o.cover) {
    const c = document.createElement('div'); c.className = 'cover'; c.style.position = 'absolute'; c.style.pointerEvents = 'none';
    place(c, o.cover); c.style.background = o.cover.color; layer.appendChild(c);
  }
  for (const o of mine) {
    let el;
    if (o.type === 'pen') {
      el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      el.setAttribute('class', 'ink'); el.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`);
      el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      line.setAttribute('points', o.points.map(q => q.join(',')).join(' '));
      line.setAttribute('class', mode === 'select' ? 'obj' : '');
      line.style.cssText = `fill:none;stroke:${o.color};stroke-width:${o.width};stroke-linecap:round;stroke-linejoin:round;pointer-events:${mode === 'select' ? 'stroke' : 'none'};cursor:move;position:static;outline:none;${selected === o.id ? 'filter:drop-shadow(0 0 2px #0284c7)' : ''}`;
      line.dataset.id = o.id; el.appendChild(line); layer.appendChild(el);
      line.addEventListener('pointerdown', e => startDrag(e, o, p, layer, false));
      continue;
    }
    el = document.createElement('div');
    el.className = 'obj' + (selected === o.id ? ' sel' : ''); el.dataset.id = o.id;
    if (o.type === 'text') {
      el.classList.add('txt');
      el.textContent = o.text;
      el.style.cssText = `left:${o.x * zoom}px;top:${o.y * zoom}px;font:${isItalic(o) ? 'italic ' : ''}${o.bold ? 700 : 400} ${o.size * zoom}px/1.2 'ed-${o.font}';color:${o.color};font-kerning:none;font-variant-ligatures:none`;
      loadFont(o).catch(() => {});
      el.ondblclick = () => startTyping(o);
    } else {
      place(el, o);
      if (o.type === 'rect') { el.style.background = o.color; el.style.opacity = o.opacity; }
      else el.innerHTML = `<img src="${assets[o.asset]}" class="obj-img">`;
      if (selected === o.id) {
        const h = document.createElement('div'); h.className = 'handle'; el.appendChild(h);
        h.addEventListener('pointerdown', e => startDrag(e, o, p, layer, true));
      }
    }
    el.addEventListener('pointerdown', e => { if (!el.isContentEditable) startDrag(e, o, p, layer, false); });
    layer.appendChild(el);
  }
}

const layerOf = pageId => [...document.querySelectorAll('.stage')].find(s => s.page.id === pageId)?.querySelector('.layer');
const current = () => objects.find(o => o.id === selected);
function redraw(o) { const p = pages.find(q => q.id === o.page), l = layerOf(o.page); if (p && l) drawObjects(p, l); }

function select(o) {
  const prev = current(); selected = o?.id || null;
  if (prev && prev !== o) {
    // bấm vào dòng chữ rồi bỏ đi mà không sửa: giữ nguyên chữ gốc của PDF
    if (prev.orig && JSON.stringify({ ...prev, orig: undefined }) === prev.orig) discardEdit(prev);
    else redraw(prev);
  }
  if (!o) return syncBars();
  redraw(o);
  syncBars();
  if (o.type === 'text') { $('fontSel').value = o.font; $('sizeInp').value = o.size; $('boldBtn').classList.toggle('active', o.bold); $('italicBtn').classList.toggle('active', o.italic); }
  if (o.color) $('colorInp').value = o.color;
}

function discardEdit(o) {
  objects = objects.filter(x => x !== o); redraw(o);
  const line = layerOf(o.page)?.querySelector(`[data-key="${o.lineKey}"]`);
  if (line) line.hidden = false;
  if (undoStack.at(-1) === snapshot()) undoStack.pop();
  updateButtons();
}

function startTyping(o) {
  const el = layerOf(o.page)?.querySelector(`.txt[data-id="${o.id}"]`);
  if (!el) return;
  const before = snapshot();
  try { el.contentEditable = 'plaintext-only'; } catch (_) { el.contentEditable = 'true'; }
  el.focus();
  getSelection().selectAllChildren(el); getSelection().collapseToEnd();
  el.oninput = () => { o.text = el.innerText.replace(/\n$/, ''); dirty = true; };
  el.onblur = () => {
    el.contentEditable = 'false';
    const old = JSON.parse(before).objects.find(x => x.id === o.id);
    if (!o.text && !o.cover) { objects = objects.filter(x => x !== o); redraw(o); }
    else if (old && old.text !== o.text) { undoStack.push(before); redoStack = []; updateButtons(); }
  };
}

/* ---------- Chuột / cảm ứng ---------- */
// Đổi toạ độ màn hình sang toạ độ trang (có tính xoay trang)
function toPage(e, layer, p) {
  const r = layer.getBoundingClientRect();
  const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const a = -p.rot * Math.PI / 180;
  return [(dx * Math.cos(a) - dy * Math.sin(a)) / zoom + p.w / 2, (dx * Math.sin(a) + dy * Math.cos(a)) / zoom + p.h / 2];
}
function track(move, up) {
  const end = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); up?.(); };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
}
function startDrag(e, o, p, layer, resize) {
  if (mode !== 'select') return;
  e.stopPropagation(); e.preventDefault();
  document.activeElement?.blur();
  const wasSelected = selected === o.id;
  select(o);
  const [sx, sy] = toPage(e, layer, p), orig = structuredClone(o), before = snapshot();
  let moved = false;
  track(ev => {
    const [x, y] = toPage(ev, layer, p), dx = x - sx, dy = y - sy;
    if (!moved && Math.hypot(dx, dy) * zoom < 3) return;
    moved = true;
    if (resize) {
      o.w = Math.max(10, orig.w + dx);
      o.h = o.type === 'image' ? o.w * orig.h / orig.w : Math.max(6, orig.h + dy);
    } else if (o.type === 'pen') o.points = orig.points.map(([a, b]) => [a + dx, b + dy]);
    else { o.x = orig.x + dx; o.y = orig.y + dy; }
    redraw(o);
  }, () => {
    if (moved) { undoStack.push(before); redoStack = []; dirty = true; updateButtons(); }
    else if (wasSelected && !resize && o.type === 'text') startTyping(o); // chạm lần nữa để sửa chữ
  });
}

function bindLayer(layer, p) {
  layer.addEventListener('click', async e => {
    if (mode === 'select') { if (e.target === layer) { document.activeElement?.blur(); select(null); } return; }
    if (mode === 'text') {
      const [x, y] = toPage(e, layer, p);
      const o = { id: newId(), type: 'text', page: p.id, text: '', x, font: $('fontSel').value, size: +$('sizeInp').value || 14,
        bold: $('boldBtn').classList.contains('active'), italic: $('italicBtn').classList.contains('active'), color: $('colorInp').value };
      o.y = y - o.size * 0.6;
      try { await loadFont(o); } catch (err) { return alert(err.message); }
      commit(); objects.push(o); setMode('select'); select(o); startTyping(o);
    }
  });
  layer.addEventListener('pointerdown', e => {
    if (mode === 'select' || mode === 'text' || !e.isPrimary) return;
    e.preventDefault();
    const [x, y] = toPage(e, layer, p);
    commit();
    const o = mode === 'pen'
      ? { id: newId(), type: 'pen', page: p.id, points: [[x, y]], color: $('colorInp').value === '#000000' ? '#1d4ed8' : $('colorInp').value, width: 2 }
      : { id: newId(), type: 'rect', page: p.id, x, y, w: 0, h: 0, color: mode === 'mark' ? '#fde047' : '#ffffff', opacity: mode === 'mark' ? 0.4 : 1 };
    objects.push(o);
    track(ev => {
      const [nx, ny] = toPage(ev, layer, p);
      if (o.type === 'pen') o.points.push([nx, ny]);
      else Object.assign(o, { x: Math.min(x, nx), y: Math.min(y, ny), w: Math.abs(nx - x), h: Math.abs(ny - y) });
      drawObjects(p, layer);
    }, () => {
      if (o.type === 'pen' ? o.points.length < 2 : (o.w < 3 || o.h < 3)) { objects = objects.filter(q => q !== o); undoStack.pop(); updateButtons(); drawObjects(p, layer); }
    });
  });
}

function pageAction(act, n) {
  if (act === 'up' && n === 0) return;
  if (act === 'down' && n === pages.length - 1) return;
  if (act === 'remove' && pages.length === 1) return alert(t('lastPage'));
  commit();
  if (act === 'up') [pages[n - 1], pages[n]] = [pages[n], pages[n - 1]];
  if (act === 'down') [pages[n + 1], pages[n]] = [pages[n], pages[n + 1]];
  if (act === 'rotate') pages[n].rot = (pages[n].rot + 90) % 360;
  if (act === 'remove') { objects = objects.filter(o => o.page !== pages[n].id); pages.splice(n, 1); }
  renderAll();
}

/* ---------- Ảnh và chữ ký ---------- */
// Trang nằm gần giữa màn hình nhất
function visiblePage() {
  const mid = innerHeight / 2;
  const dist = s => { const r = s.getBoundingClientRect(); return r.top > mid ? r.top - mid : r.bottom < mid ? mid - r.bottom : 0; };
  return [...document.querySelectorAll('.stage')].sort((a, b) => dist(a) - dist(b))[0]?.page;
}
function addImage(dataUrl) {
  const img = new Image();
  img.onload = () => {
    const p = visiblePage(), w = Math.min(200, p.w * 0.5), h = w * img.height / img.width;
    // chuyển mọi định dạng về PNG/JPEG để pdf-lib nhúng được
    if (!/^data:image\/(png|jpeg)/.test(dataUrl)) {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); dataUrl = c.toDataURL('image/png');
    }
    const asset = newId(); assets[asset] = dataUrl;
    commit();
    const o = { id: newId(), type: 'image', page: p.id, asset, x: (p.w - w) / 2, y: (p.h - h) / 2, w, h };
    objects.push(o); setMode('select'); select(o);
  };
  img.onerror = () => alert(t('badImage'));
  img.src = dataUrl;
}
document.querySelectorAll('[data-zoom]').forEach(b => b.onclick = () => $(b.dataset.zoom).click());
$('ocrBtn').onclick = () => queueOcr(visiblePage());
$('imgBtn').onclick = () => $('imgInput').click();
$('imgInput').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = () => addImage(r.result); r.readAsDataURL(f); e.target.value = '';
};

const pad = $('signPad'), ctx = pad.getContext('2d');
let signed = false;
const showSign = v => { $('signModal').classList.toggle('hidden', !v); $('signModal').classList.toggle('flex', v); };
const clearPad = () => { ctx.clearRect(0, 0, pad.width, pad.height); signed = false; };
$('signBtn').onclick = () => { clearPad(); showSign(true); };
$('signClear').onclick = clearPad;
$('signCancel').onclick = () => showSign(false);
$('signOk').onclick = () => { if (!signed) return; showSign(false); addImage(pad.toDataURL('image/png')); };
pad.onpointerdown = e => {
  const at = ev => { const r = pad.getBoundingClientRect(); return [(ev.clientX - r.left) * pad.width / r.width, (ev.clientY - r.top) * pad.height / r.height]; };
  Object.assign(ctx, { lineWidth: 6, lineCap: 'round', lineJoin: 'round', strokeStyle: '#0f2a7a' });
  ctx.beginPath(); ctx.moveTo(...at(e));
  track(ev => { ctx.lineTo(...at(ev)); ctx.stroke(); signed = true; });
};

/* ---------- Thanh công cụ ---------- */
function setMode(m) {
  mode = m;
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === m));
  document.querySelectorAll('.layer').forEach(l => { l.className = 'layer mode-' + m; drawObjects(l.parentElement.page, l); });
  syncBars();
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { select(null); setMode(b.dataset.mode); });

async function applyStyle(patch) {
  const o = current(); if (!o) return;
  if (o.type === 'text') { try { await loadFont({ ...o, ...patch }); } catch (e) { return alert(e.message); } }
  commit();
  if (o.type === 'text') Object.assign(o, patch); else if (patch.color && o.type !== 'image') o.color = patch.color;
  redraw(o);
}
$('fontSel').onchange = e => applyStyle({ font: e.target.value });
$('sizeInp').onchange = e => applyStyle({ size: Math.max(4, +e.target.value || 14) });
$('colorInp').onchange = e => applyStyle({ color: e.target.value });
for (const [id, prop] of [['boldBtn', 'bold'], ['italicBtn', 'italic']])
  $(id).onclick = () => { $(id).classList.toggle('active'); applyStyle({ [prop]: $(id).classList.contains('active') }); };

function removeSelected() {
  const o = current(); if (!o) return;
  commit(); objects = objects.filter(x => x !== o); selected = null; redraw(o); syncBars();
  const line = o.lineKey && layerOf(o.page)?.querySelector(`[data-key="${o.lineKey}"]`);
  if (line) line.hidden = false; // khôi phục chữ gốc
}
$('delBtn').onclick = removeSelected;
$('undoBtn').onclick = () => restore(undoStack, redoStack);
$('redoBtn').onclick = () => restore(redoStack, undoStack);
$('zoomIn').onclick = () => { zoom = Math.min(3, zoom * 1.2); renderAll(); };
$('zoomOut').onclick = () => { zoom = Math.max(0.3, zoom / 1.2); renderAll(); };
addEventListener('keydown', e => {
  if (e.target.isContentEditable) { if (e.key === 'Escape') e.target.blur(); return; }
  if (/INPUT|SELECT/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(), ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? $('redoBtn').click() : $('undoBtn').click(); }
  else if (ctrl && k === 'y') { e.preventDefault(); $('redoBtn').click(); }
  else if (k === 'delete' || k === 'backspace') removeSelected();
});

/* ---------- Xuất PDF ---------- */
const color = hex => rgb(...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));

// fontkit đọc lố cuối file ở một số font (vd. Cousine, Carlito) nên cần đệm thêm byte 0
function padFont(buffer) {
  const padded = new Uint8Array(buffer.byteLength + 64);
  padded.set(new Uint8Array(buffer));
  return padded;
}

async function buildPdf() {
  const out = await PDFDocument.create();
  out.registerFontkit(fontkit);
  const fonts = {}, images = {}, copied = {};
  // chép tất cả trang của mỗi file trong một lần để không nhân đôi font/ảnh
  for (let s = 0; s < sources.length; s++) {
    const idx = pages.filter(p => p.src === s).map(p => p.index);
    if (!idx.length) continue;
    const srcDoc = await PDFDocument.load(sources[s].bytes);
    (await out.copyPages(srcDoc, idx)).forEach((pg, i) => copied[s + ':' + idx[i]] = pg);
  }
  for (const p of pages) {
    const page = out.addPage(copied[p.src + ':' + p.index]);
    const vp = (await sources[p.src].doc.getPage(p.index + 1)).getViewport({ scale: 1 });
    const pt = (x, y) => { const [a, b] = vp.convertToPdfPoint(x, y); return { x: a, y: b }; };
    const rotate = degrees(p.baseRot);
    const box = (b, extra) => page.drawRectangle({ ...pt(b.x, b.y + b.h), width: b.w, height: b.h, rotate, ...extra });
    const mine = objects.filter(o => o.page === p.id);
    for (const o of mine) if (o.cover) box(o.cover, { color: color(o.cover.color) });
    for (const o of mine) {
      if (o.type === 'rect') box(o, { color: color(o.color), opacity: o.opacity });
      else if (o.type === 'image') {
        images[o.asset] ||= assets[o.asset].startsWith('data:image/png') ? await out.embedPng(assets[o.asset]) : await out.embedJpg(assets[o.asset]);
        page.drawImage(images[o.asset], { ...pt(o.x, o.y + o.h), width: o.w, height: o.h, rotate });
      } else if (o.type === 'pen') {
        for (let i = 1; i < o.points.length; i++)
          page.drawLine({ start: pt(...o.points[i - 1]), end: pt(...o.points[i]), thickness: o.width, color: color(o.color), lineCap: LineCapStyle.Round });
      } else if (o.text) {
        const key = o.font + variant(o);
        fonts[key] ||= await out.embedFont(padFont(await loadFont(o)), { features: { liga: false, kern: false } });
        o.text.normalize('NFC').split('\n').forEach((line, i) => {
          if (line) page.drawText(line, { ...pt(o.x, o.y + o.size * (FAMILIES[o.font].base + i * 1.2)), size: o.size, font: fonts[key], color: color(o.color), rotate });
        });
      }
    }
    page.setRotation(degrees((p.baseRot + p.rot) % 360));
  }
  let bytes = await out.save();
  if ($('secureChk').checked) bytes = await flatten(bytes);
  return bytes;
}

// Chuyển các trang có chỗ sửa/che thành ảnh để xoá hẳn nội dung nằm bên dưới
async function flatten(bytes) {
  const need = pages.map(p => objects.some(o => o.page === p.id && (o.cover || (o.type === 'rect' && o.opacity === 1) || o.type === 'image')));
  if (!need.includes(true)) return bytes;
  const rendered = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
  const input = await PDFDocument.load(bytes), out = await PDFDocument.create();
  const keep = need.map((n, i) => n ? -1 : i).filter(i => i >= 0);
  const copies = await out.copyPages(input, keep);
  for (let i = 0; i < need.length; i++) {
    if (!need[i]) { out.addPage(copies[keep.indexOf(i)]); continue; }
    const page = await rendered.getPage(i + 1), vp = page.getViewport({ scale: 2.5 });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp, intent: 'print' }).promise;
    const jpg = await out.embedJpg(c.toDataURL('image/jpeg', 0.92));
    const w = vp.width / 2.5, h = vp.height / 2.5;
    out.addPage([w, h]).drawImage(jpg, { x: 0, y: 0, width: w, height: h });
  }
  return out.save();
}

/* ---------- Hoàn tất: chia sẻ hoặc tải xuống ---------- */
let result = null; // File PDF vừa tạo

const showDone = v => { $('doneModal').classList.toggle('hidden', !v); $('doneModal').classList.toggle('flex', v); };

// Tạo file trước, để nút Chia sẻ gọi được ngay khi người dùng chạm (yêu cầu của trình duyệt)
async function prepare() {
  document.activeElement?.blur();
  select(null);
  busy(t('building'));
  try {
    result = new File([await buildPdf()], fileName + '_edited.pdf', { type: 'application/pdf' });
    $('doneInfo').textContent = `${result.name} • ${(result.size / 1048576).toFixed(2)} MB`;
    const canShare = !!navigator.canShare?.({ files: [result] });
    $('shareBtn').classList.toggle('hidden', !canShare);
    $('shareNote').classList.toggle('hidden', canShare);
    showDone(true);
  } catch (e) { console.error(e); showDone(false); alert(t('exportFail', { e: e.message })); }
  finally { busy(); }
}
$('doneBtn').onclick = prepare;
$('secureChk').onchange = prepare;
$('backBtn').onclick = () => showDone(false);

$('shareBtn').onclick = async () => {
  try {
    await navigator.share({ files: [result], title: result.name });
    dirty = false;
  } catch (e) {
    if (e.name !== 'AbortError') alert(t('shareFail'));
  }
};
$('saveBtn').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(result);
  link.download = result.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  dirty = false;
};

/* ---------- Menu Chèn / Thêm ---------- */
function closeMenus(except) {
  document.querySelectorAll('[data-menu]').forEach(b => {
    const open = b.dataset.menu === except && $(except).classList.contains('hidden');
    b.classList.toggle('open', open); $(b.dataset.menu).classList.toggle('hidden', !open);
  });
}
document.querySelectorAll('[data-menu]').forEach(b => b.onclick = () => closeMenus(b.dataset.menu));
addEventListener('click', e => { if (!e.target.closest('[data-menu]')) closeMenus(); });

/* ---------- Chọn file ---------- */
$('dropzone').onclick = () => $('fileInput').click();
$('mergeBtn').onclick = () => $('fileInput').click();
$('fileInput').onchange = e => { openFile(e.target.files[0]); e.target.value = ''; };
['dragenter', 'dragover'].forEach(n => addEventListener(n, e => { e.preventDefault(); $('dropzone').classList.add('drag-over'); }));
['dragleave', 'drop'].forEach(n => addEventListener(n, e => { e.preventDefault(); $('dropzone').classList.remove('drag-over'); }));
addEventListener('drop', e => openFile(e.dataTransfer?.files[0]));
$('closeBtn').onclick = () => { if (!dirty || confirm(t('confirmClose'))) { dirty = false; location.reload(); } };
addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });
