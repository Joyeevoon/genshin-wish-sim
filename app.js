/* 祈愿 · 自定义角色卡池（粉丝自制模拟器） */
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const app = $('#app');
const { ELEMENTS, elementSVG } = window.GI;

/* ---------------- 文案字典 ---------------- */
const STR = {
  needArt: '先上传角色立绘，再来祈愿吧',
  noFate: '纠缠之缘与原石都不够了（右上角 + 可补充模拟原石）',
  primoAdded: '已补充 1600 原石（模拟）',
  converted: n => `原石已自动兑换 ${n} 个纠缠之缘`,
  shop: '模拟器里暂不开放尘辉兑换',
  otherTab: '这是装饰卡池，当前只开放自定义角色卡池',
  close: '这是模拟器，没有可以退出的地方哦',
  share: '截图就能分享啦（模拟器不含分享功能）',
  uploaded: '立绘已上传，可以去「抠图」把背景去掉',
  noPersist: '当前浏览器无法保存图片，刷新后需要重新上传',
};

/* ---------------- 默认数据 ---------------- */
const DEF_TEXT = {
  tag: '角色活动祈愿', title: '万序衍盈', upTitle: '获取概率提升！',
  guarantee: '每十次祈愿必出四星或以上物品。',
  desc: '活动限定五星角色仅可在UP期间，通过对应祈愿获得。具体内容查看【详情】。',
  timeLabel: '剩余时间', time: '20天4时13分',
  name: '米提亚', epithet: '列律名虚', uid: 'UID: 344634105', firstGet: 50,
};
const DEF = () => ({
  text: { ...DEF_TEXT }, showUp: true, element: 'electro', customIcon: false, useCut: true,
  cur: { glitter: 0, dust: 4225, primo: 34, fate: 54 },
  tf: { banner: null, thumb: null, reveal: null, card: null }, history: [],
});
const KEY = 'gwish.v1';
let S;
try { S = Object.assign(DEF(), JSON.parse(localStorage.getItem(KEY) || '{}')); S.text = { ...DEF_TEXT, ...S.text }; S.tf = { ...DEF().tf, ...S.tf }; } catch { S = DEF(); }
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }, 200); };

/* ---------------- IndexedDB（图片） ---------------- */
const mem = {};
let idbOK = true;
const idb = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('gwish', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('b');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('b', mode), q = fn(t.objectStore('b')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
  return {
    async get(k) { if (!idbOK) return mem[k]; try { return await tx('readonly', s => s.get(k)); } catch { idbOK = false; return mem[k]; } },
    async set(k, v) { mem[k] = v; if (!idbOK) return; try { await tx('readwrite', s => s.put(v, k)); } catch { idbOK = false; toast(STR.noPersist); } },
    async del(k) { delete mem[k]; if (!idbOK) return; try { await tx('readwrite', s => s.delete(k)); } catch {} },
  };
})();

/* ---------------- 横屏适配 ---------------- */
let ROT = false, K = 1;
const coarse = matchMedia('(pointer:coarse)').matches;
function fit() {
  const vw = innerWidth, vh = innerHeight;
  ROT = coarse && vh > vw;
  const W = ROT ? vh : vw, H = ROT ? vw : vh;
  app.style.width = W + 'px'; app.style.height = H + 'px';
  app.style.transform = ROT ? `translateX(${vw}px) rotate(90deg)` : 'none';
  K = Math.min(W / 1600, H / 720);
  app.style.setProperty('--k', K);
  drawSky(); if (!$('#drawer').classList.contains('hide')) sizePreview(); if (!$('#cutter').classList.contains('hide')) sizeCutCanvas();
}
addEventListener('resize', fit); addEventListener('orientationchange', () => setTimeout(fit, 250));
/* 指针 → 元素内的相对坐标（自动处理旋转） */
function frac(el, e) {
  const r = el.getBoundingClientRect();
  if (!ROT) return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  return { x: (e.clientY - r.top) / r.height, y: (r.right - e.clientX) / r.width };
}
function tryLandscape() {
  if (!coarse) return;
  const el = document.documentElement;
  const p = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : null;
  if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
}
document.addEventListener('pointerdown', function once() { document.removeEventListener('pointerdown', once, true); tryLandscape(); }, true);

/* ---------------- 立绘与定位 ---------------- */
const SLOT = { banner: { W: 1093, H: 565 }, thumb: { W: 163, H: 76 }, reveal: { W: 1600, H: 720 }, card: { W: 124.6, H: 541.9 } };
const ART = { ready: false, url: '', aspect: 1, opaque: false, a: null, w: 0, h: 0 };
let artURL = '';
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
async function blobImg(b) { const u = URL.createObjectURL(b); try { return await loadImg(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 2000); } }

function analyse(img) {
  const n = 220, sc = Math.min(1, n / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * sc)), h = Math.max(1, Math.round(img.naturalHeight * sc));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  let solid = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
  const A = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { const a = d[i * 4 + 3]; A[i] = a; if (a > 248) solid++; if (a > 40) { const px = i % w, py = (i - px) / w; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; } }
  const opaque = solid > w * h * 0.985 || x1 <= x0;
  if (opaque) return { opaque, bx0: 0, by0: 0, bx1: 1, by1: 1, hx: 0.5, hy: 0.22 };
  const bh = y1 - y0 + 1, band = Math.max(4, Math.round(bh * 0.28)), col = new Float32Array(w);
  for (let y = y0; y < y0 + band && y < h; y++) for (let xx = x0; xx <= x1; xx++) if (A[y * w + xx] > 40) col[xx] += 1;
  const win = Math.max(2, Math.round((x1 - x0) * 0.08));
  let best = -1, hxp = (x0 + x1) / 2;
  for (let xx = x0; xx <= x1; xx++) { let s = 0; for (let k = -win; k <= win; k++) s += col[xx + k] || 0; if (s > best) { best = s; hxp = xx; } }
  let top = y0;
  outer: for (let y = y0; y <= y1; y++) for (let k = -win; k <= win; k++) { const xx = hxp + k; if (xx >= 0 && xx < w && A[y * w + xx] > 40) { top = y; break outer; } }
  return { opaque, bx0: x0 / w, by0: y0 / h, bx1: (x1 + 1) / w, by1: (y1 + 1) / h, hx: hxp / w, hy: Math.min(y1, top + bh * 0.08) / h };
}

function autoTf(slot) {
  const a = ART.a, asp = ART.aspect, { W, H } = SLOT[slot];
  const wf = s => s * H * asp / W; // image width as fraction of slot width
  const figH = Math.max(0.2, a.by1 - a.by0);
  let s, l, t;
  if (a.opaque) {
    if (slot === 'banner') { s = Math.max(1.0, 0.62 * W / (H * asp)); l = 1 - wf(s); t = 0.5 - s / 2; }
    else if (slot === 'thumb') { s = 2.6; l = 0.5 - a.hx * wf(s); t = 0.42 - a.hy * s; }
    else if (slot === 'reveal') { s = 1.0; l = 0.5 - wf(s) / 2; t = 0; }
    else { s = 1.0; l = 0.5 - wf(s) / 2; t = 0; }
  } else if (slot === 'banner') {
    s = 1.16 / figH; const cx = (a.bx0 + a.bx1) / 2;
    l = 0.6 - (a.hx * 0.6 + cx * 0.4) * wf(s); t = 0.035 - a.by0 * s;
  } else if (slot === 'thumb') {
    s = 3.3 / figH; l = 0.5 - a.hx * wf(s); t = 0.44 - a.hy * s;
  } else if (slot === 'reveal') {
    s = 0.98 / figH; const fw = (a.bx1 - a.bx0) * wf(s);
    if (fw > 0.62 * 1600 / W) s *= (0.62 / fw);
    l = 0.5 - ((a.bx0 + a.bx1) / 2) * wf(s); t = 0.035 - a.by0 * s;
  } else {
    s = 1.3 / figH; l = 0.5 - a.hx * wf(s); t = 0.2 - a.hy * s;
  }
  return { s, l, t };
}
const tfOf = slot => S.tf[slot] || autoTf(slot);
function place(img, slot) {
  if (!ART.ready) return;
  const t = tfOf(slot), { W, H } = SLOT[slot], wp = t.s * H * ART.aspect / W * 100;
  img.style.height = t.s * 100 + '%'; img.style.width = wp + '%';
  img.style.left = t.l * 100 + '%'; img.style.top = t.t * 100 + '%';
}
const SLOT_IMGS = () => ({ banner: $('#slotBanner img'), thumb: $('#slotThumb img'), reveal: $('#slotReveal img'), card: [...$$('.c5 .slot img')] });
function applyTf() {
  const m = SLOT_IMGS();
  for (const k of Object.keys(m)) [].concat(m[k]).forEach(i => i && place(i, k));
  if (!$('#drawer').classList.contains('hide')) renderPreview();
}

async function loadArt() {
  const orig = await idb.get('orig'), cut = await idb.get('cut');
  const blob = S.useCut && cut ? cut : orig;
  if (artURL) URL.revokeObjectURL(artURL);
  if (!blob) { ART.ready = false; artURL = ''; renderArt(); return; }
  artURL = URL.createObjectURL(blob);
  const img = await loadImg(artURL);
  Object.assign(ART, { ready: true, url: artURL, aspect: img.naturalWidth / img.naturalHeight, w: img.naturalWidth, h: img.naturalHeight, a: analyse(img) });
  ART.opaque = ART.a.opaque;
  renderArt();
}
function renderArt() {
  const has = ART.ready;
  app.classList.toggle('has-art', has);
  $('#tab1').classList.toggle('has', has);
  $('#banner').classList.toggle('opaque', has && ART.opaque);
  $('#slotReveal').classList.toggle('opaque', has && ART.opaque);
  const m = SLOT_IMGS();
  for (const k of Object.keys(m)) [].concat(m[k]).forEach(i => { if (!i) return; if (has) { i.src = ART.url; i.style.display = ''; } else { i.removeAttribute('src'); i.style.display = 'none'; } });
  $('#upThumb').innerHTML = has ? `<img src="${ART.url}" alt="">` : '未上传';
  $('#useCut').checked = !!S.useCut;
  applyTf();
}

async function normalise(file) {
  const img = await blobImg(file);
  const max = 1600, sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * sc), h = Math.round(img.naturalHeight * sc);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data; let alpha = false;
  for (let i = 3; i < d.length; i += 16) if (d[i] < 250) { alpha = true; break; }
  return new Promise(r => c.toBlob(r, alpha ? 'image/png' : 'image/jpeg', 0.92));
}
async function onArtFile(file) {
  if (!file) return;
  try {
    const b = await normalise(file);
    await idb.set('orig', b); await idb.del('cut');
    S.tf = { banner: null, thumb: null, reveal: null, card: null }; S.useCut = true; save();
    editor.ready = false; await loadArt(); toast(STR.uploaded);
  } catch (e) { console.error(e); toast('这张图片读不出来，换一张试试'); }
}
$('#fileArt').onchange = e => { onArtFile(e.target.files[0]); e.target.value = ''; };
const pickArt = () => $('#fileArt').click();

/* ---------------- 文案 / 图标 / 数值渲染 ---------------- */
function fitText(el, base, maxW, min = 16) {
  el.style.fontSize = base + 'px';
  let f = base;
  while (el.scrollWidth > maxW && f > min) { f -= 1; el.style.fontSize = f + 'px'; }
}
let iconURL = '';
async function iconHTML() {
  if (S.customIcon) { const b = await idb.get('icon'); if (b) { if (!iconURL) iconURL = URL.createObjectURL(b); return `<img src="${iconURL}" alt="">`; } }
  return elementSVG(S.element);
}
async function render() {
  const T = S.text, E = ELEMENTS[S.element] || ELEMENTS.electro;
  app.style.setProperty('--el', E.glow);
  $('#tTag').textContent = T.tag; $('#tTitle').textContent = T.title; $('#tUp').textContent = T.upTitle;
  $('#tGuar').textContent = T.guarantee; $('#tDesc').textContent = T.desc;
  $('#tTimeLabel').textContent = T.timeLabel; $('#tTime').textContent = T.time;
  $('#tName').textContent = T.name; $('#tEpi').textContent = T.epithet; $('#tUid').textContent = T.uid;
  $('#rvName').textContent = T.name; $('#rvEpi').textContent = T.epithet;
  $$('.vFirst').forEach(e => e.textContent = T.firstGet);
  fitText($('#tTitle'), 66, 420, 28); fitText($('#tTag'), 18, 236, 12); fitText($('#tUp'), 25, 420, 16);
  fitText($('.bn-bar'), 20, 450, 13); fitText($('#tName'), 58, 300, 22); fitText($('#rvName'), 58, 560, 24);
  const nm = $('#tName'); $('#upBadge').style.left = (76 + Math.min(nm.scrollWidth, 300) + 4) + 'px';
  $('#upBadge').style.display = S.showUp ? '' : 'none';
  const ih = await iconHTML();
  ['#elHome', '#elReveal'].forEach(s => $(s).innerHTML = ih);
  $$('.c5 .elem').forEach(e => e.innerHTML = ih);
  $('#stHome').innerHTML = $('#stReveal').innerHTML = '<i></i>'.repeat(5);
  $('#vGlitter').textContent = S.cur.glitter; $('#vDust').textContent = S.cur.dust;
  $('#vPrimo').textContent = S.cur.primo; $('#vFate').textContent = S.cur.fate;
  drawBannerFx();
}
$$('.ci[data-ic]').forEach(e => e.innerHTML = `<img src="assets/ic-${e.dataset.ic}.webp" alt="">`);

/* 横幅背景装饰 */
function drawBannerFx() {
  const cv = $('#bnFx'), W = 1093, H = 565, dpr = Math.min(2, (devicePixelRatio || 1) * K * 1.2) || 1;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const el = (ELEMENTS[S.element] || ELEMENTS.electro);
  // 光芒射线
  c.save(); c.translate(700, 230);
  for (let i = 0; i < 26; i++) { c.rotate(Math.PI * 2 / 26 + rnd() * 0.05); const g = c.createLinearGradient(0, 0, 520, 0); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.lineTo(520, -10 - rnd() * 14); c.lineTo(520, 10 + rnd() * 14); c.fill(); }
  c.restore();
  // 星轨圆环
  c.lineWidth = 2;
  [[690, 250, 330, 120, -0.35, .45], [700, 240, 420, 170, 0.2, .28], [760, 300, 260, 260, 0, .18]].forEach(([x, y, rx, ry, r, a]) => { c.strokeStyle = `rgba(255,255,255,${a})`; c.beginPath(); c.ellipse(x, y, rx, ry, r, 0, Math.PI * 2); c.stroke(); });
  // 星座节点
  const pts = [[520, 120], [600, 70], [690, 105], [780, 60], [880, 120], [960, 90], [1010, 200]];
  c.strokeStyle = 'rgba(220,240,255,.55)'; c.lineWidth = 1.6; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke();
  pts.forEach(([x, y]) => { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); c.strokeStyle = 'rgba(200,230,255,.6)'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.stroke(); });
  // 星点
  for (let i = 0; i < 160; i++) { const x = 420 + rnd() * 680, y = rnd() * H, r = rnd() ** 3 * 2.4 + .4; c.fillStyle = `rgba(255,255,255,${.3 + rnd() * .6})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  // 光球
  const g = c.createRadialGradient(640, 150, 0, 640, 150, 90); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(.25, el.c1); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.globalAlpha = .55; c.fillStyle = g; c.beginPath(); c.arc(640, 150, 90, 0, 7); c.fill(); c.globalAlpha = 1;
  // 左侧丝带
  c.strokeStyle = 'rgba(160,140,210,.22)'; c.lineWidth = 26; c.beginPath(); c.moveTo(-40, 520); c.bezierCurveTo(200, 420, 260, 140, 520, 40); c.stroke();
  c.strokeStyle = 'rgba(160,140,210,.15)'; c.lineWidth = 10; c.beginPath(); c.moveTo(60, 600); c.bezierCurveTo(260, 470, 340, 220, 560, 120); c.stroke();
}
/* 展示页星空 + 速度线 */
function drawSky() {
  const cv = $('#rvSky'), dpr = Math.min(2, devicePixelRatio || 1), w = app.clientWidth, h = app.clientHeight;
  if (!w) return;
  cv.width = w * dpr; cv.height = h * dpr; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cx = w / 2, cy = h * 0.46, R = Math.hypot(w, h);
  for (let i = 0; i < 90; i++) { const a = rnd() * Math.PI * 2, r0 = R * (0.18 + rnd() * 0.2), len = R * (0.15 + rnd() * 0.35); c.strokeStyle = `rgba(200,205,225,${.05 + rnd() * .12})`; c.lineWidth = .6 + rnd() * 2.2; c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len)); c.stroke(); }
  for (let i = 0; i < 420; i++) { const x = rnd() * w, y = rnd() * h * .85, r = rnd() ** 3 * 1.8 + .3, a = .25 + rnd() * .7 * (1 - y / h); c.fillStyle = `rgba(${200 + rnd() * 55},${215 + rnd() * 40},255,${a})`; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
}

/* ---------------- 十连卡片 ---------------- */
const CARD_PATH = 'M0 27.5C6 27.5 10 24 13 19C17 12 24 8 32 6C36 5 38 3 40 0C42 3 44 5 48 6C56 8 63 12 67 19C70 24 74 27.5 80 27.5L80 317.5C74 317.5 70 321 67 326C63 333 56 337 48 340C44 341.5 42 345 40 348C38 345 36 341.5 32 340C24 337 17 333 13 326C10 321 6 317.5 0 317.5Z';
app.style.setProperty('--cardMask', `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 348' preserveAspectRatio='none'><path d='${CARD_PATH}'/></svg>`)}")`);
app.style.setProperty('--cropMask', `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 86 408' preserveAspectRatio='none'><path transform='translate(3 41.5)' d='${CARD_PATH}' fill='#fff' stroke='#fff' stroke-width='2.4'/></svg>`)}")`);
const cx = k => (131 + 83.4 * k) * 1.5702;
function fiveCard(k) {
  return `<div class="card c5" style="left:${cx(k) - 67}px;animation-delay:${0.05 * k}s">
    <i class="beam"></i><span class="spk" style="left:96px;top:-6px"></span><span class="spk" style="left:-18px;top:560px;transform:scale(.7)"></span>
    <div class="frame"><div class="inner"><div class="slot${ART.opaque ? ' opaque' : ''}"><img alt="" src="${ART.url}"></div><i class="shade"></i><div class="elem"></div><div class="stars">${'<i></i>'.repeat(5)}</div></div>
    <svg class="outline" viewBox="0 0 80 348" preserveAspectRatio="none"><path d="${CARD_PATH}" fill="none" stroke="#fff3cf" stroke-width="2.4" vector-effect="non-scaling-stroke"/><path d="${CARD_PATH}" fill="none" stroke="#f0b94e" stroke-width="6" opacity=".55" vector-effect="non-scaling-stroke" style="filter:blur(3px)"/></svg>
    <span class="newb">新</span></div></div>`;
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const WEAPONS = { 2: '沐浴龙血的剑', 3: '弹弓', 4: '弹弓', 5: '鸦羽弓', 6: '反曲弓', 7: '飞天御剑', 8: '鸦羽弓', 9: '沐浴龙血的剑' };
async function buildCards(items) {
  const html = items.map((it, k) => it.r === 5 ? fiveCard(k) : `<div class="card c${it.r}" style="left:${cx(k) - 67}px;animation-delay:${0.05 * k}s"><i class="glow"></i><img src="assets/card${it.img}.webp" alt="">${it.r === 4 ? '<span class="spk"></span><em class="conv">转化</em>' : ''}</div>`).join('');
  $('#cards').innerHTML = html;
  const ih = await iconHTML();
  $$('.c5 .elem').forEach(e => e.innerHTML = ih);
  $$('.c5 .slot img').forEach(i => place(i, 'card'));
}

/* ---------------- 祈愿流程 ---------------- */
let busy = false, curItems = [], curN = 1, tapLock = 0;
const vid = $('#vid');
// 预加载动画（带进度）
(async () => {
  const bar = $('#vidLoad b');
  try {
    const r = await fetch('assets/pull.mp4'); const total = +r.headers.get('content-length') || 0;
    const rd = r.body.getReader(), parts = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) bar.style.width = (got / total * 100).toFixed(1) + '%'; }
    vid.src = URL.createObjectURL(new Blob(parts, { type: 'video/mp4' })); vid.load();
  } catch { /* 预加载失败就直接流式播放 */ }
  $('#vidLoad').classList.add('hide');
})();

function pull(n) {
  if (busy) return;
  if (!ART.ready) { toast(STR.needArt); openDrawer(); return; }
  const c = S.cur;
  if (c.fate < n) {
    const miss = n - c.fate;
    if (c.primo < miss * 160) { toast(STR.noFate); return; }
    c.primo -= miss * 160; c.fate += miss; toast(STR.converted(miss));
  }
  c.fate -= n;
  busy = true; curN = n;
  const five = { r: 5, name: S.text.name };
  if (n === 1) curItems = [five];
  else {
    const threes = shuffle([2, 3, 4, 5, 6, 7, 8, 9]).map(i => ({ r: 3, img: i, name: WEAPONS[i] }));
    curItems = [five, { r: 4, img: 1, name: '四星角色' }, ...threes];
  }
  c.dust += curItems.filter(i => i.r === 3).length * 15;
  c.glitter += curItems.filter(i => i.r === 4).length * 2;
  S.history.unshift({ t: Date.now(), n, items: curItems.map(i => ({ r: i.r, name: i.name })) });
  S.history = S.history.slice(0, 100);
  save(); render();
  playClip();
}
function playClip() {
  $('#vidLayer').classList.remove('hide');
  $('#tapPlay').classList.add('hide');
  vid.currentTime = 0;
  const p = vid.play();
  if (p && p.catch) p.catch(() => { $('#tapPlay').classList.remove('hide'); });
}
$('#tapPlay').onclick = e => { e.stopPropagation(); $('#tapPlay').classList.add('hide'); vid.play().catch(() => fallbackBurst()); };
vid.addEventListener('ended', () => busy && toReveal());
vid.addEventListener('error', () => { if (busy && !$('#vidLayer').classList.contains('hide')) fallbackBurst(); });
$('#vSkip').onclick = e => { e.stopPropagation(); vid.pause(); toReveal(); };
function fallbackBurst() { const b = $('#burst'); b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); setTimeout(toReveal, 1200); }
let revealing = false;
function toReveal() {
  if (revealing) return; revealing = true;
  const f = $('#flash'); f.classList.remove('out'); f.style.transition = 'opacity .45s ease-in'; f.classList.add('on');
  setTimeout(() => {
    $('#vidLayer').classList.add('hide'); $('#burst').classList.remove('on');
    const rv = $('#reveal'); rv.classList.remove('hide', 'play'); drawSky(); applyTf();
    $$('#stReveal i').forEach((s, i) => s.style.animationDelay = (0.9 + i * 0.12) + 's');
    void rv.offsetWidth; rv.classList.add('play');
    f.style.transition = ''; f.classList.add('out'); f.classList.remove('on');
    tapLock = Date.now() + 1400; revealing = false;
  }, 870);
}
function afterReveal() {
  if (Date.now() < tapLock) return;
  $('#reveal').classList.add('hide'); $('#reveal').classList.remove('play');
  if (curN === 10) showSummary(); else finish();
}
$('#reveal').addEventListener('click', e => { if (e.target.closest('[data-share]')) return; afterReveal(); });
$('#rvSkip').onclick = e => { e.stopPropagation(); tapLock = 0; afterReveal(); };
async function showSummary() {
  const sm = $('#summary'); sm.classList.remove('play');
  await buildCards(curItems);
  sm.classList.remove('hide'); void sm.offsetWidth; sm.classList.add('play');
}
function finish() { $('#summary').classList.add('hide'); busy = false; }
$('#smClose').onclick = finish;
$$('[data-share]').forEach(b => b.onclick = e => { e.stopPropagation(); toast(STR.share); });
$('#pull1').onclick = () => pull(1);
$('#pull10').onclick = () => pull(10);
$('#addPrimo').onclick = () => { S.cur.primo += 1600; save(); render(); toast(STR.primoAdded); };
$('#btnShop').onclick = () => toast(STR.shop);
$('#homeClose').onclick = () => toast(STR.close);
$$('.tabx').forEach(t => t.onclick = () => toast(STR.otherTab));
$('#tab1').onclick = () => { if (!ART.ready) pickArt(); };

/* ---------------- 弹窗 ---------------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function modal(title, html) { $('#mdTitle').textContent = title; $('#mdBody').innerHTML = html; $('#modal').classList.remove('hide'); }
$('#mdClose').onclick = () => $('#modal').classList.add('hide');
$('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').classList.add('hide'); };
$('#btnDetail').onclick = () => {
  const T = S.text, E = ELEMENTS[S.element];
  modal('祈愿详情', `<p><b>「${esc(T.title)}」${esc(T.tag)}</b></p><p>UP 五星角色：<b>${esc(T.name)}</b>（${esc(T.epithet)}・${E ? E.name : ''}元素）</p><p>${esc(T.guarantee)}</p><p>${esc(T.desc)}</p><p>${esc(T.timeLabel)}：${esc(T.time)}</p><p style="color:#8a7c66;font-size:12px">本页为粉丝自制模拟器：每次祈愿都会获得 UP 角色，十连另含一名四星与八件三星武器。不涉及任何真实充值。</p>`);
};
$('#btnHist').onclick = () => {
  const rows = S.history.flatMap(h => h.items.map(it => `<tr><td>${it.r === 5 ? '角色' : it.r === 4 ? '角色' : '武器'}</td><td class="r${it.r}">${esc(it.name)}（${it.r}星）</td><td>${esc(S.text.tag)}</td><td>${new Date(h.t).toLocaleString('zh-CN', { hour12: false })}</td></tr>`)).slice(0, 200).join('');
  modal('祈愿记录', rows ? `<table><tr><th>类型</th><th>名称</th><th>祈愿类型</th><th>时间</th></tr>${rows}</table>` : '<p>还没有祈愿记录。</p>');
};

/* ---------------- 自定义抽屉 ---------------- */
let pvSlot = 'banner';
function openDrawer(focusKey) {
  $('#drawer').classList.remove('hide'); fillForm(); sizePreview();
  if (focusKey) { const i = $(`#drawer [data-k="${focusKey}"]`); if (i) { i.scrollIntoView({ block: 'center' }); setTimeout(() => i.focus({ preventScroll: true }), 60); } }
}
$('#openEdit').onclick = () => openDrawer();
$('#closeEdit').onclick = () => $('#drawer').classList.add('hide');
$$('[data-f]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); openDrawer(el.dataset.f); }));
$('#banner').onclick = () => { if (!ART.ready) return; openDrawer(); setSlot('banner'); };
$('#bnUpload').onclick = e => { e.stopPropagation(); pickArt(); };

function fillForm() {
  $$('#drawer [data-k]').forEach(i => i.value = S.text[i.dataset.k]);
  $$('#drawer [data-c]').forEach(i => i.value = S.cur[i.dataset.c]);
  $('#showUp').checked = S.showUp; $('#useCut').checked = S.useCut;
  $('#elPick').innerHTML = Object.keys(ELEMENTS).map(k => `<button type="button" data-el="${k}" class="${!S.customIcon && S.element === k ? 'on' : ''}" title="${ELEMENTS[k].name}">${elementSVG(k)}</button>`).join('');
  $$('#elPick button').forEach(b => b.onclick = () => { S.element = b.dataset.el; S.customIcon = false; save(); render(); fillForm(); });
}
$$('#drawer [data-k]').forEach(i => i.addEventListener('input', () => { const k = i.dataset.k; S.text[k] = k === 'firstGet' ? Math.max(0, +i.value || 0) : i.value; save(); render(); }));
$$('#drawer [data-c]').forEach(i => i.addEventListener('input', () => { S.cur[i.dataset.c] = Math.max(0, Math.floor(+i.value || 0)); save(); render(); }));
$('#showUp').onchange = e => { S.showUp = e.target.checked; save(); render(); };
$('#useCut').onchange = async e => { S.useCut = e.target.checked; save(); await loadArt(); };
$('#fileIcon').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const b = await normalise(f); await idb.set('icon', b); if (iconURL) URL.revokeObjectURL(iconURL); iconURL = ''; S.customIcon = true; save(); render(); fillForm(); };
$('#clrIcon').onclick = () => { S.customIcon = false; save(); render(); fillForm(); };
$('#resetText').onclick = () => { S.text = { ...DEF_TEXT }; S.showUp = true; save(); render(); fillForm(); toast('文案已恢复默认'); };
$('#clearArt').onclick = async () => { await idb.del('orig'); await idb.del('cut'); editor.ready = false; S.tf = DEF().tf; save(); await loadArt(); toast('立绘已清除'); };

/* 位置预览 */
function setSlot(s) { pvSlot = s; $$('#slotSeg button').forEach(b => b.classList.toggle('on', b.dataset.s === s)); sizePreview(); }
$$('#slotSeg button').forEach(b => b.onclick = () => setSlot(b.dataset.s));
function sizePreview() {
  const wrap = $('.pv-wrap'), pv = $('#pv'), { W, H } = SLOT[pvSlot];
  const mw = wrap.clientWidth - 24, mh = wrap.clientHeight - 20, sc = Math.min(mw / W, mh / H);
  pv.style.width = W * sc + 'px'; pv.style.height = H * sc + 'px';
  pv.className = 'pv ' + pvSlot + '-pv' + (ART.opaque && pvSlot === 'banner' ? ' opaque-banner' : '');
  if (pvSlot === 'card') { pv.style.webkitMask = pv.style.mask = 'var(--cardMask) center/100% 100% no-repeat'; } else { pv.style.webkitMask = pv.style.mask = ''; }
  renderPreview();
}
function renderPreview() {
  const img = $('#pvIn img');
  if (!ART.ready) { img.style.display = 'none'; $('#pvScale').disabled = true; return; }
  img.style.display = ''; if (img.getAttribute('src') !== ART.url) img.src = ART.url;
  place(img, pvSlot);
  const pct = Math.round(tfOf(pvSlot).s / autoTf(pvSlot).s * 100);
  $('#pvScale').disabled = false; $('#pvScale').value = pct; $('#pvScaleV').textContent = pct + '%';
}
function setTf(slot, t) {
  const auto = autoTf(slot), { W, H } = SLOT[slot];
  t.s = Math.min(auto.s * 5, Math.max(auto.s * 0.2, t.s));
  const wf = t.s * H * ART.aspect / W;
  t.l = Math.min(1.5, Math.max(-0.5 - wf + 0.1, t.l)); t.t = Math.min(1.5, Math.max(-0.5 - t.s + 0.1, t.t));
  S.tf[slot] = t; applyTf(); save();
}
function zoomAt(slot, f, fx, fy) { const t = { ...tfOf(slot) }, s2 = t.s * f; t.l = fx - (fx - t.l) * (s2 / t.s); t.t = fy - (fy - t.t) * (s2 / t.s); t.s = s2; setTf(slot, t); }
$('#pvScale').oninput = e => { const want = autoTf(pvSlot).s * e.target.value / 100; zoomAt(pvSlot, want / tfOf(pvSlot).s, 0.5, 0.5); };
$('#fitOne').onclick = () => { S.tf[pvSlot] = null; save(); applyTf(); };
$('#fitAll').onclick = () => { S.tf = DEF().tf; save(); applyTf(); toast('已全部自动适配'); };
(() => {
  const pv = $('#pv'), pts = new Map(); let last = null;
  const snap = () => { const a = [...pts.values()]; if (a.length === 1) return { x: a[0].f.x, y: a[0].f.y }; const [p, q] = a; return { x: (p.f.x + q.f.x) / 2, y: (p.f.y + q.f.y) / 2, d: Math.hypot(p.cx - q.cx, p.cy - q.cy) }; };
  pv.addEventListener('pointerdown', e => { if (!ART.ready) return; pv.setPointerCapture(e.pointerId); pts.set(e.pointerId, { f: frac(pv, e), cx: e.clientX, cy: e.clientY }); last = snap(); e.preventDefault(); });
  pv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, { f: frac(pv, e), cx: e.clientX, cy: e.clientY });
    const now = snap(); if (!last) { last = now; return; }
    const t = { ...tfOf(pvSlot) }; t.l += now.x - last.x; t.t += now.y - last.y; setTf(pvSlot, t);
    if (now.d && last.d) zoomAt(pvSlot, now.d / last.d, now.x, now.y);
    last = now;
  });
  const up = e => { pts.delete(e.pointerId); last = pts.size ? snap() : null; };
  pv.addEventListener('pointerup', up); pv.addEventListener('pointercancel', up);
  pv.addEventListener('wheel', e => { if (!ART.ready) return; e.preventDefault(); const f = frac(pv, e); zoomAt(pvSlot, Math.exp(-e.deltaY * 0.0015), f.x, f.y); }, { passive: false });
})();

/* ---------------- 抠图编辑器 ---------------- */
const editor = { ready: false, w: 0, h: 0, rgba: null, origA: null, mask: null, cv: null, ctx: null, work: null, undo: [], tool: 'move' };
async function openCutter() {
  $('#cutter').classList.remove('hide');
  await initEditor(); sizeCutCanvas();
}
$('#openCut').onclick = () => { if (!ART.ready) { toast('先上传立绘'); return; } openCutter(); };
$('#closeCut').onclick = $('#cutDone').onclick = () => $('#cutter').classList.add('hide');
async function initEditor() {
  if (editor.ready) return;
  const ob = await idb.get('orig'); $('#ctEmpty').style.display = ob ? 'none' : '';
  if (!ob) return;
  const cb = (await idb.get('cut')) || ob;
  const [oi, ci] = await Promise.all([blobImg(ob), blobImg(cb)]);
  const w = oi.naturalWidth, h = oi.naturalHeight;
  const o = document.createElement('canvas'); o.width = w; o.height = h;
  const octx = o.getContext('2d', { willReadFrequently: true }); octx.drawImage(oi, 0, 0);
  const od = octx.getImageData(0, 0, w, h);
  octx.clearRect(0, 0, w, h); octx.drawImage(ci, 0, 0, w, h);
  const md = octx.getImageData(0, 0, w, h).data;
  Object.assign(editor, { w, h, rgba: od.data, origA: new Uint8Array(w * h), mask: new Uint8Array(w * h), undo: [] });
  for (let i = 0; i < w * h; i++) { editor.origA[i] = od.data[i * 4 + 3]; editor.mask[i] = md[i * 4 + 3]; }
  if (!editor.cv) { editor.cv = document.createElement('canvas'); $('#ctWrap').prepend(editor.cv); bindEditorPointer(); }
  editor.cv.width = w; editor.cv.height = h; editor.ctx = editor.cv.getContext('2d', { willReadFrequently: true });
  editor.work = new ImageData(new Uint8ClampedArray(od.data), w, h);
  compose(0, 0, w, h); editor.ready = true;
}
function sizeCutCanvas() {
  if (!editor.cv || !editor.ready) return;
  const v = $('#ctView'), mw = v.clientWidth - 20, mh = v.clientHeight - 20, sc = Math.min(mw / editor.w, mh / editor.h);
  editor.cv.style.width = editor.w * sc + 'px'; editor.cv.style.height = editor.h * sc + 'px';
  editor.disp = editor.w * sc;
}
function compose(x, y, w, h) {
  const { work, mask, origA } = editor, W = editor.w, d = work.data;
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) { const i = yy * W + xx; d[i * 4 + 3] = Math.min(origA[i], mask[i]); }
  editor.ctx.putImageData(work, 0, 0, x, y, w, h);
}
function pushUndo() { editor.undo.push(editor.mask.slice()); if (editor.undo.length > 10) editor.undo.shift(); }
$('#btnUndo').onclick = () => { if (!editor.ready || !editor.undo.length) return toast('没有可撤销的操作'); editor.mask = editor.undo.pop(); compose(0, 0, editor.w, editor.h); commit(); };
$('#btnReset').onclick = async () => { if (!editor.ready) return; pushUndo(); editor.mask.fill(255); compose(0, 0, editor.w, editor.h); await idb.del('cut'); await loadArt(); };
let commitT;
function commit() {
  clearTimeout(commitT);
  commitT = setTimeout(async () => {
    const blob = await new Promise(r => editor.cv.toBlob(r, 'image/png'));
    await idb.set('cut', blob); S.useCut = true; save(); await loadArt();
  }, 160);
}
$$('#toolSeg button').forEach(b => b.onclick = () => {
  editor.tool = b.dataset.tool; $$('#toolSeg button').forEach(x => x.classList.toggle('on', x === b));
  $('#ctWrap').className = 'ct-canvas tool-' + editor.tool;
});
const tolEl = $('#tol'), brushEl = $('#brush');
tolEl.oninput = () => $('#tolV').textContent = tolEl.value;
brushEl.oninput = () => $('#brushV').textContent = brushEl.value;
function floodClear(seeds, tol, local) {
  const { w, h, rgba, mask } = editor, seen = new Uint8Array(w * h), stack = new Int32Array(w * h), ref = new Int32Array(w * h);
  const T = (tol * 2.2) ** 2, L = local ? (tol * 0.55) ** 2 : Infinity;
  let sp = 0, n = 0;
  for (const q of seeds) if (!seen[q]) { seen[q] = 1; ref[q] = q; stack[sp++] = q; }
  while (sp) {
    const i = stack[--sp]; mask[i] = 0; n++;
    const x = i % w, y = (i - x) / w, r0 = ref[i];
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
      if (j < 0 || seen[j]) continue;
      const dr = rgba[j * 4] - rgba[r0 * 4], dg = rgba[j * 4 + 1] - rgba[r0 * 4 + 1], db = rgba[j * 4 + 2] - rgba[r0 * 4 + 2];
      if (dr * dr + dg * dg + db * db > T) continue;
      if (local) { const lr = rgba[j * 4] - rgba[i * 4], lg = rgba[j * 4 + 1] - rgba[i * 4 + 1], lb = rgba[j * 4 + 2] - rgba[i * 4 + 2]; if (lr * lr + lg * lg + lb * lb > L) continue; }
      seen[j] = 1; ref[j] = r0; stack[sp++] = j;
    }
  }
  const m2 = mask.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (!mask[i] || seen[i]) continue;
    const z = seen[i - 1] + seen[i + 1] + seen[i - w] + seen[i + w];
    if (z) m2[i] = Math.min(mask[i], 255 - z * 45);
  }
  editor.mask = m2;
  return n;
}
async function need() { if (!editor.ready) await initEditor(); if (!editor.ready) { toast('先上传立绘'); return false; } return true; }
$('#btnEdge').onclick = async () => {
  if (!await need()) return; pushUndo();
  const { w, h, origA } = editor, seeds = [];
  for (let x = 0; x < w; x += 2) seeds.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y += 2) seeds.push(y * w, y * w + w - 1);
  const n = floodClear(seeds.filter(i => origA[i] > 0), +tolEl.value, true);
  compose(0, 0, w, h); commit();
  toast(n > w * h * 0.03 ? '已去掉背景色，可用橡皮修细节' : '背景比较复杂，试试「智能抠图」');
};
function bindEditorPointer() {
  const wrap = $('#ctWrap'), ring = $('#ring'), cv = editor.cv;
  let last = null;
  const pos = e => { const f = frac(cv, e); return { x: f.x * editor.w, y: f.y * editor.h, fx: f.x, fy: f.y, k: editor.w / (editor.disp || editor.w) }; };
  wrap.addEventListener('pointermove', e => {
    const isBrush = editor.tool === 'erase' || editor.tool === 'restore', p = pos(e);
    ring.style.display = isBrush && editor.ready ? 'block' : 'none';
    ring.style.left = p.fx * 100 + '%'; ring.style.top = p.fy * 100 + '%';
    ring.style.width = ring.style.height = brushEl.value + 'px';
    if (!last) return;
    strokeTo(last, p); last = p;
  });
  wrap.addEventListener('pointerleave', () => ring.style.display = 'none');
  wrap.addEventListener('pointerdown', e => {
    if (!editor.ready) return;
    const p = pos(e); if (p.x < 0 || p.y < 0 || p.x >= editor.w || p.y >= editor.h) return;
    if (editor.tool === 'wand') { pushUndo(); floodClear([Math.floor(p.y) * editor.w + Math.floor(p.x)], +tolEl.value, false); compose(0, 0, editor.w, editor.h); commit(); return; }
    if (editor.tool === 'erase' || editor.tool === 'restore') { wrap.setPointerCapture(e.pointerId); pushUndo(); last = p; dab(p); e.preventDefault(); }
  });
  const end = () => { if (last) { last = null; commit(); } };
  wrap.addEventListener('pointerup', end); wrap.addEventListener('pointercancel', end);
}
function strokeTo(a, b) {
  const r = brushEl.value / 2 * b.k, d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(d / (r / 3)));
  for (let i = 1; i <= n; i++) dab({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n, k: b.k });
}
function dab(p) {
  const r = brushEl.value / 2 * p.k, { w, h, mask } = editor, er = editor.tool === 'erase';
  const x0 = Math.max(0, Math.floor(p.x - r)), x1 = Math.min(w - 1, Math.ceil(p.x + r)), y0 = Math.max(0, Math.floor(p.y - r)), y1 = Math.min(h - 1, Math.ceil(p.y + r));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const d = Math.hypot(x - p.x, y - p.y) / r; if (d > 1) continue;
    const v = d < 0.7 ? 1 : (1 - d) / 0.3, i = y * w + x;
    mask[i] = er ? Math.min(mask[i], Math.round(255 * (1 - v))) : Math.max(mask[i], Math.round(255 * v));
  }
  if (x1 >= x0 && y1 >= y0) compose(x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}
/* 把角色内部（与外部背景不连通）的半透明空洞补实，例如脸部被误判的区域 */
function fillHoles() {
  const { w, h, mask } = editor, out = new Uint8Array(w * h), st = new Int32Array(w * h); let sp = 0;
  const push = i => { if (!out[i] && mask[i] < 128) { out[i] = 1; st[sp++] = i; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (sp) { const i = st[--sp], x = i % w; if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (h - 1)) push(i + w); }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; if (out[i] || mask[i] === 255) continue;
    if (out[i - 1] || out[i + 1] || out[i - w] || out[i + w]) continue;
    mask[i] = 255;
  }
}
let aiBusy = false;
$('#btnAI').onclick = async () => {
  if (aiBusy || !await need()) return;
  aiBusy = true; const btn = $('#btnAI'), prog = $('#aiProg'); btn.disabled = true; prog.classList.add('on');
  const set = (p, t) => { prog.querySelector('b').style.width = p + '%'; prog.querySelector('span').textContent = t; };
  set(3, '正在加载抠图模型（首次较慢）…');
  try {
    const lib = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm');
    const fn = lib.removeBackground || lib.default;
    const ob = await idb.get('orig'), seen = {};
    const out = await fn(ob, {
      model: coarse ? 'isnet_quint8' : 'isnet_fp16', output: { format: 'image/png', type: 'mask' },
      progress: (k, c, t) => { seen[k] = [c, t]; let C = 0, T = 0; for (const [x, y] of Object.values(seen)) { C += x; T += y; } if (T) set(Math.min(92, 3 + C / T * 85), `下载模型 ${(C / 1048576).toFixed(0)} / ${(T / 1048576).toFixed(0)} MB`); },
    });
    set(95, '正在识别角色…');
    const mi = await blobImg(out), c = document.createElement('canvas'); c.width = editor.w; c.height = editor.h;
    const cx2 = c.getContext('2d', { willReadFrequently: true }); cx2.drawImage(mi, 0, 0, editor.w, editor.h);
    const md = cx2.getImageData(0, 0, editor.w, editor.h).data;
    pushUndo();
    let alphaVar = false; for (let i = 3; i < md.length; i += 4097) if (md[i] < 250) { alphaVar = true; break; }
    for (let i = 0; i < editor.w * editor.h; i++) { const v = alphaVar ? md[i * 4 + 3] : md[i * 4]; editor.mask[i] = v <= 24 ? 0 : v >= 110 ? 255 : Math.round((v - 24) * 255 / 86); }
    fillHoles();
    compose(0, 0, editor.w, editor.h); commit();
    set(100, '完成'); toast('抠图完成，可以用橡皮 / 恢复笔修边');
  } catch (err) {
    console.error(err); set(0, '智能抠图没能运行'); toast('智能抠图没能运行（网络或设备不支持），可以用「去除纯色背景」/ 魔棒 / 橡皮');
  } finally { aiBusy = false; btn.disabled = false; setTimeout(() => prog.classList.remove('on'), 1600); }
};


/* ---------------- 玩法引导 ---------------- */
const GUIDE = [
  { r: [302, 75, 1093, 565], t: '欢迎来到祈愿模拟器！先上传你的角色立绘——它会同时出现在横幅、左侧格子、抽卡展示和十连金卡里。', at: [340, 380] },
  { r: [256, 12, 270, 42], t: '点「自定义」打开编辑面板：上传立绘、抠图去背景，还能改文案、换元素图标、调整各处立绘位置。' },
  { r: [855, 430, 400, 150], t: '角色名、称号小字、卡池标题、说明文字……横幅上的文字点一下就能直接修改。' },
  { r: [43, 76, 163, 76], t: '左侧格子会自动对准立绘的头部；想换个角度，在面板「立绘位置 → 左侧格子」里拖动或缩放。' },
  { r: [936, 12, 486, 44], t: '纠缠之缘不够时会自动用 160 原石兑换 1 个；点原石旁的 + 可以补充模拟原石。' },
  { r: [884, 627, 616, 68], t: '点「祈愿1次 / 祈愿10次」：先播祈愿动画，再展示你的角色；十连还会接着展示十张结果卡。展示页点任意位置继续。' },
];
let gi = 0;
function showGuide(i) {
  gi = Math.max(0, Math.min(GUIDE.length - 1, i));
  const g = GUIDE[gi], [x, y, w, h] = g.r, hole = $('#gdHole'), tip = $('#gdTip');
  $('#guide').classList.remove('hide');
  Object.assign(hole.style, { left: x - 6 + 'px', top: y - 6 + 'px', width: w + 12 + 'px', height: h + 12 + 'px' });
  $('#gdStep').textContent = `玩法引导 ${gi + 1} / ${GUIDE.length}`; $('#gdText').textContent = g.t;
  $('#gdPrev').style.visibility = gi ? '' : 'hidden';
  $('#gdNext').textContent = gi === GUIDE.length - 1 ? '开始祈愿' : '下一步';
  const TW = 460, TH = tip.offsetHeight || 190;
  let L, T;
  if (g.at) [L, T] = g.at;
  else {
    L = Math.min(1600 - TW - 20, Math.max(20, x + w / 2 - TW / 2));
    T = y + h + 22 + TH < 712 ? y + h + 22 : y - 22 - TH;
  }
  tip.style.left = L + 'px'; tip.style.top = T + 'px';
}
function endGuide() { $('#guide').classList.add('hide'); S.guided = true; save(); }
$('#gdNext').onclick = e => { e.stopPropagation(); gi === GUIDE.length - 1 ? endGuide() : showGuide(gi + 1); };
$('#gdPrev').onclick = e => { e.stopPropagation(); showGuide(gi - 1); };
$('#gdSkip').onclick = e => { e.stopPropagation(); endGuide(); };
$('#guide').addEventListener('click', e => e.stopPropagation());
$('#openGuide').onclick = () => { $('#drawer').classList.add('hide'); showGuide(0); requestAnimationFrame(() => showGuide(0)); };

/* ---------------- toast ---------------- */
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

/* ---------------- 启动 ---------------- */
fit(); render(); loadArt();
if (!S.guided) setTimeout(() => { showGuide(0); requestAnimationFrame(() => showGuide(0)); }, 600);
document.fonts && document.fonts.ready.then(render);
window.__gwish = { S, ART, pull, openDrawer, openCutter, onArtFile, editor };
})();
