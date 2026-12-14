(function () {
'use strict';
const E = window.PDE;
const $ = s => document.querySelector(s);
const $$ = s => Array.prototype.slice.call(document.querySelectorAll(s));

/* ------------------------------------------------------------- palette */
const C = { plaster: '#E2DFD6', ink: '#241E19', slate: '#26302C', ruling: '#3E6A4F', madder: '#8F2B22', brass: '#9A7634' };
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const RGB = {}; for (const k in C) RGB[k] = hex(C[k]);
RGB.white = [255, 255, 255];
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')';
const FT = '"Spectral", Georgia, serif', FD = '"IM Fell English", Georgia, serif', FM = '"KaTeX_Math", "Spectral", Georgia, serif';
/* Axis letters in the same italic as the typeset maths: base letter plus optional subscript. */
function mathLabel(ctx, k, x, y, size, align) {
  const base = k === 'z' || k === 'x' || k === 'y' || k === 'P' ? k : 'f';
  const sub = base === 'f' && k !== 'f' ? k.slice(1) : '';
  ctx.font = 'italic ' + size + 'px ' + FM;
  const wb = ctx.measureText(base).width;
  ctx.font = 'italic ' + Math.round(size * 0.68) + 'px ' + FM;
  const ws = sub ? ctx.measureText(sub).width + 1 : 0;
  const w = wb + ws;
  const x0 = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  ctx.font = 'italic ' + size + 'px ' + FM; ctx.fillText(base, x0, y);
  if (sub) { ctx.font = 'italic ' + Math.round(size * 0.68) + 'px ' + FM; ctx.fillText(sub, x0 + wb + 1, y + size * 0.28); }
  ctx.textAlign = prevAlign;
}
const nw = h => '<span class="nw">' + h + '</span>';

/* --------------------------------------------------------------- maths */
function hasKatex() { return typeof window.katex !== 'undefined'; }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function putTex(el, t, display, fallback) {
  if (hasKatex()) { try { katex.render(t, el, { throwOnError: false, displayMode: !!display, strict: 'ignore' }); return; } catch (e) { /* fall through */ } }
  el.textContent = fallback || t;
}
function texHTML(t, display, fallback) {
  if (hasKatex()) { try { return katex.renderToString(t, { throwOnError: false, displayMode: !!display, strict: 'ignore' }); } catch (e) { /* fall through */ } }
  return '<span>' + esc(fallback || t) + '</span>';
}
const nodeHTML = (n, display) => texHTML(E.tex(n), display, E.plain(n));
const fmt = (x, s) => E.fmtNum(x, s || 5);
const fmtTex = x => E.fmtNum(x, 4).replace('−', '-').replace(/e(-?\d+)/, '\\times 10^{$1}');

/* ----------------------------------------------------------- specimens */
const SPEC = [
  { no: 1, src: 'x^3 + y^3 - 3a x y', dom: [-2, 2, -2, 2], P: [1.4, 0.6], params: { a: 1 }, tag: 'saddle at the origin, minimum at (a, a)' },
  { no: 2, src: 'log(x^2 + y^2)', dom: [-2, 2, -2, 2], P: [1, 0.5], tag: 'harmonic; undefined at the origin' },
  { no: 3, src: 'tan^-1(y/x)', dom: [0.1, 2, -2, 2], P: [1, 0.6], tag: 'harmonic; the polar angle θ for x > 0' },
  { no: 4, src: 'x^y', dom: [0.1, 3, -2, 2], P: [1.5, 0.5], tag: 'variable base and variable exponent' },
  { no: 5, src: 'e^(xy)', dom: [-1.5, 1.5, -1.5, 1.5], P: [0.6, 0.4], tag: 'the mixed derivative needs the product rule' },
  { no: 6, src: 'e^x (x cos y - y sin y)', dom: [-2, 1, -3, 3], P: [0, 1], tag: 'harmonic; product and chain rules together' },
  { no: 7, src: 'x^2 - y^2', dom: [-2, 2, -2, 2], P: [0.8, -0.5], tag: 'the plain saddle' },
  { no: 8, src: 'sin x cos y', dom: [-3, 3, -3, 3], P: [0.7, 0.4], tag: 'egg-crate; nine stationary points in view' },
  { no: 9, src: 'e^(-(x^2 + y^2))', dom: [-2, 2, -2, 2], P: [0.6, 0.3], tag: 'a single hill' }
];
const LEDGER = [
  { no: 1, stmt: 'If $u = x^3 + y^3 - 3axy$, find $u_x$, $u_{xx}$ and $u_{xy}$.', claims: [
    { lab: 'u_x', d: 'fx', hand: '3x^2 - 3a y', tex: '3x^2-3ay' },
    { lab: 'u_{xx}', d: 'fxx', hand: '6x', tex: '6x' },
    { lab: 'u_{xy}', d: 'fxy', hand: '-3a', tex: '-3a' }] },
  { no: 2, stmt: 'If $u = \\log(x^2+y^2)$, find $u_{xx}$ and show that $u_{xx}+u_{yy}=0$.', claims: [
    { lab: 'u_{xx}', d: 'fxx', hand: '2(y^2 - x^2)/(x^2 + y^2)^2', tex: '\\dfrac{2(y^2-x^2)}{(x^2+y^2)^2}' },
    { lab: 'u_{xx}+u_{yy}', d: 'lap', hand: '0', tex: '0' }] },
  { no: 3, stmt: 'If $u = \\tan^{-1}(y/x)$, find $u_x$ and $u_{xy}$, and verify that $u_{xx}+u_{yy}=0$.', claims: [
    { lab: 'u_x', d: 'fx', hand: '-y/(x^2 + y^2)', tex: '-\\dfrac{y}{x^2+y^2}' },
    { lab: 'u_{xy}', d: 'fxy', hand: '(y^2 - x^2)/(x^2 + y^2)^2', tex: '\\dfrac{y^2-x^2}{(x^2+y^2)^2}' },
    { lab: 'u_{xx}+u_{yy}', d: 'lap', hand: '0', tex: '0' }] },
  { no: 4, stmt: 'If $u = x^y$, show that $u_{xy} = u_{yx}$.', claims: [
    { lab: 'u_{xy}', d: 'fxy', hand: 'x^(y-1) (1 + y log x)', tex: 'x^{y-1}(1+y\\log x)' },
    { lab: 'u_{yx}', d: 'fyx', hand: 'x^(y-1) (1 + y log x)', tex: 'x^{y-1}(1+y\\log x)' }] },
  { no: 5, stmt: 'If $u = e^{xy}$, find $u_{xx}$ and $u_{xy}$.', claims: [
    { lab: 'u_{xx}', d: 'fxx', hand: 'y^2 e^(xy)', tex: 'y^2e^{xy}' },
    { lab: 'u_{xy}', d: 'fxy', hand: 'e^(xy) (1 + xy)', tex: 'e^{xy}(1+xy)' }] },
  { no: 6, stmt: 'If $u = e^x(x\\cos y - y\\sin y)$, find $u_x$ and show that $u_{xx}+u_{yy}=0$.', claims: [
    { lab: 'u_x', d: 'fx', hand: 'e^x (x cos y - y sin y + cos y)', tex: 'e^x(x\\cos y-y\\sin y+\\cos y)' },
    { lab: 'u_{xx}+u_{yy}', d: 'lap', hand: '0', tex: '0' }] }
];

/* ---------------------------------------------------------------- state */
const KEYS = ['f', 'fx', 'fy', 'fxx', 'fxy', 'fyx', 'fyy'];
const LAB = { f: 'f', fx: 'f_x', fy: 'f_y', fxx: 'f_{xx}', fxy: 'f_{xy}', fyx: 'f_{yx}', fyy: 'f_{yy}' };
const PLAIN = { f: 'f', fx: 'fₓ', fy: 'f_y', fxx: 'fₓₓ', fxy: 'fₓᵧ', fyx: 'fᵧₓ', fyy: 'fᵧᵧ' };
const SLOPES = { f: ['fx', 'fy'], fx: ['fxx', 'fxy'], fy: ['fyx', 'fyy'] };
const DER = [
  { k: 'fx', of: 'f', v: 'x', hold: 'y', leib: '\\frac{\\partial f}{\\partial x}' },
  { k: 'fy', of: 'f', v: 'y', hold: 'x', leib: '\\frac{\\partial f}{\\partial y}' },
  { k: 'fxx', of: 'fx', v: 'x', hold: 'y', leib: '\\frac{\\partial^2 f}{\\partial x^2}' },
  { k: 'fxy', of: 'fx', v: 'y', hold: 'x', leib: '\\frac{\\partial^2 f}{\\partial y\\,\\partial x}' },
  { k: 'fyx', of: 'fy', v: 'x', hold: 'y', leib: '\\frac{\\partial^2 f}{\\partial x\\,\\partial y}' },
  { k: 'fyy', of: 'fy', v: 'y', hold: 'x', leib: '\\frac{\\partial^2 f}{\\partial y^2}' }
];
const PLATES = ['f', 'fx', 'fy', 'fxx', 'fxy', 'fyy'];
const VIEWS = { oblique: { az: -2.3, el: 0.5 }, front: { az: 0, el: 0.06 }, side: { az: -Math.PI / 2, el: 0.06 }, top: { az: 0, el: 1.47 } };

const state = {
  src: '', A: null, dom: { x0: -2, x1: 2, y0: -2, y1: 2 }, P: { x: 1.4, y: 0.6 }, params: {},
  plate: 'f', show: { traces: true, tan: true, plane: false, cont: true },
  view: { az: -2.3, el: 0.5, zoom: 1 }, sel: 'fx', spec: 1
};
const env = {};
let F = {};
let gridCache = null;

/* --------------------------------------------------------------- helpers */
function lin(a, b, n) { const o = new Array(n); for (let i = 0; i < n; i++) o[i] = a + (b - a) * i / (n - 1); return o; }
function niceStep(span, n) {
  const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p;
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
}
function ticks(lo, hi, n) {
  const st = niceStep(hi - lo, n), out = [];
  for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-9; v += st) out.push(Math.abs(v) < st * 1e-9 ? 0 : v);
  return { list: out, step: st };
}
function fmtTick(v, step) {
  const d = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  return v.toFixed(d).replace('-', '−');
}
function zRange(vals) {
  const fin = [];
  for (const v of vals) if (isFinite(v)) fin.push(v);
  if (!fin.length) return null;
  fin.sort((a, b) => a - b);
  const n = fin.length, q = t => fin[Math.min(n - 1, Math.max(0, Math.round(t * (n - 1))))];
  let lo = fin[0], hi = fin[n - 1], clipped = false;
  /* Far-out fences: anything beyond 6 IQR of the middle half is treated as a blow-up, not shape. */
  const q1 = q(0.25), q3 = q(0.75), iqr = q3 - q1;
  if (iqr > 0) {
    const flo = q1 - 6 * iqr, fhi = q3 + 6 * iqr;
    if (lo < flo) { lo = Math.max(lo, q(0.01), flo); clipped = true; }
    if (hi > fhi) { hi = Math.min(hi, q(0.99), fhi); clipped = true; }
  }
  if (hi - lo < 1e-9) { const m = Math.max(1, Math.abs(lo) * 0.5); lo -= m; hi += m; }
  return { lo, hi, clipped };
}
function setupCanvas(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  const W = Math.max(1, Math.round(w * dpr)), H = Math.max(1, Math.round(h * dpr));
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, W: w, H: h };
}
function line(ctx, a, b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
function arrow(ctx, x0, y0, x1, y1, head) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - head * Math.cos(a - 0.38), y1 - head * Math.sin(a - 0.38));
  ctx.lineTo(x1 - head * Math.cos(a + 0.38), y1 - head * Math.sin(a + 0.38));
  ctx.closePath(); ctx.fill();
}
function slopesAt(x, y) {
  const s = SLOPES[state.plate];
  if (s) return [F[s[0]](x, y), F[s[1]](x, y)];
  const g = F[state.plate], h = 1e-4;
  return [(g(x + h, y) - g(x - h, y)) / (2 * h), (g(x, y + h) - g(x, y - h)) / (2 * h)];
}
function plateTex(k) { return k === 'f' ? 'f' : LAB[k]; }

/* ------------------------------------------------------------ analysis */
function compileAll() {
  F = {};
  for (const k of KEYS) {
    const c = E.compile(k === 'f' ? state.A.f : state.A[k].res);
    F[k] = (x, y) => { env.x = x; env.y = y; return c(env); };
  }
  const cl = E.compile(state.A.lap);
  F.lap = (x, y) => { env.x = x; env.y = y; return cl(env); };
  gridCache = null;
}
function syncParams() {
  const names = state.A ? state.A.params : [];
  for (const n of names) if (!(n in state.params)) state.params[n] = 1;
  for (const n of names) env[n] = state.params[n];
  const box = $('#params'), k = $('#params-k');
  box.hidden = k.hidden = !names.length;
  const have = $$('#params input').map(i => i.dataset.p).join(',');
  if (have === names.join(',')) { $$('#params input').forEach(i => { i.value = state.params[i.dataset.p]; }); return; }
  box.innerHTML = '';
  for (const n of names) {
    const lab = document.createElement('label');
    lab.innerHTML = '<span class="mm"></span> = ';
    putTex(lab.querySelector('.mm'), n, false, n);
    const inp = document.createElement('input');
    inp.className = 'num'; inp.type = 'number'; inp.step = '0.1'; inp.value = state.params[n]; inp.dataset.p = n;
    inp.setAttribute('aria-label', 'value of constant ' + n);
    inp.addEventListener('input', () => {
      const v = parseFloat(inp.value);
      if (!isFinite(v)) return;
      state.params[n] = v; env[n] = v; gridCache = null;
      renderNumeric();
    });
    lab.appendChild(inp);
    box.appendChild(lab);
  }
}
function showError(err, src) {
  const box = $('#err');
  if (!err) { box.classList.remove('on'); box.innerHTML = ''; return; }
  const pos = typeof err.pos === 'number' ? err.pos : -1;
  const s = E.normalize(src);
  let snip = '';
  if (pos >= 0) snip = ' <code>' + esc(s.slice(Math.max(0, pos - 12), pos)) + '<b>' + esc(s.slice(pos, pos + 1) || ' ') + '</b>' + esc(s.slice(pos + 1, pos + 10)) + '</code>';
  box.innerHTML = esc(err.message || 'Could not read that.') + (pos >= 0 ? ' at character ' + (pos + 1) + ':' + snip : '') + '<br><span style="color:var(--ink-soft)">The plates below still show the last function that parsed.</span>';
  box.classList.add('on');
}
function setFunction(src, fromUser) {
  let A;
  try { A = E.analyse(src); }
  catch (e) { showError(e, src); $('#readas').classList.add('stale'); return false; }
  showError(null);
  $('#readas').classList.remove('stale');
  state.src = src; state.A = A;
  syncParams();
  compileAll();
  putTex($('#readas'), 'f(x,y) = ' + E.tex(A.f), false, 'f(x, y) = ' + E.plain(A.f));
  if (fromUser) { state.spec = 0; markSpecimen(); }
  writeHash();
  renderIndex();
  renderWorking();
  renderNumeric();
  return true;
}
function writeHash() {
  const d = state.dom;
  const h = '#f=' + encodeURIComponent(state.src) + '&d=' + [d.x0, d.x1, d.y0, d.y1].join(',');
  try { history.replaceState(null, '', h); } catch (e) { /* file:// in some browsers */ }
}
function readHash() {
  const h = location.hash.slice(1);
  if (!h) return null;
  const out = {};
  for (const part of h.split('&')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i)] = decodeURIComponent(part.slice(i + 1)); }
  return out.f ? out : null;
}

/* -------------------------------------------------------- numeric views */
let raf = 0;
const dirty = new Set();
function schedule() { for (const a of arguments) dirty.add(a); if (!raf) raf = requestAnimationFrame(flush); }
function flush() {
  raf = 0;
  const d = Array.from(dirty); dirty.clear();
  if (!state.A) return;
  for (const k of d) {
    try {
      if (k === 'surf') drawSurf();
      else if (k === 'plan') drawPlan();
      else if (k === 'trx') drawTrace('x');
      else if (k === 'try') drawTrace('y');
    } catch (e) { console.error(e); }
  }
}
function renderNumeric() {
  clampP();
  renderProbe();
  renderChecks();
  schedule('surf', 'plan', 'trx', 'try');
}
function clampP() {
  const d = state.dom;
  state.P.x = Math.min(d.x1, Math.max(d.x0, state.P.x));
  state.P.y = Math.min(d.y1, Math.max(d.y0, state.P.y));
  $('#px').value = +state.P.x.toFixed(3);
  $('#py').value = +state.P.y.toFixed(3);
}

/* ------------------------------------------------------------ 3D plate */
function makeCam(W, H) {
  const v = state.view, ca = Math.cos(v.az), sa = Math.sin(v.az), ce = Math.cos(v.el), se = Math.sin(v.el);
  /* Fit the bounding box: width is the floor diagonal at any azimuth, height depends only on
     elevation, so turning the plate never makes it breathe. */
  const ZH = 0.72, mx = Math.min(58, W * 0.1), my = Math.min(38, H * 0.09);
  const sc = Math.min((W - 2 * mx) / (2 * Math.SQRT2 * 1.06), (H - 2 * my) / (2 * (ZH * ce + Math.SQRT2 * se) * 1.06)) * v.zoom;
  const cx = W / 2, cy = H / 2 + 4;
  return {
    ca, sa, ce, se,
    p(X, Y, Z) {
      const xr = X * ca - Y * sa, yr = X * sa + Y * ca;
      const up = Z * ce + yr * se, dep = yr * ce - Z * se;
      const k = 1 / (1 + dep * 0.09);
      return [cx + xr * sc * k, cy - up * sc * k, dep];
    }
  };
}
function getGrid() {
  const d = state.dom, key = [state.plate, d.x0, d.x1, d.y0, d.y1, state.src, JSON.stringify(state.params)].join('|');
  if (gridCache && gridCache.key === key) return gridCache;
  const N = 41, xs = lin(d.x0, d.x1, N), ys = lin(d.y0, d.y1, N), g = F[state.plate];
  const G = [], flat = [];
  for (let i = 0; i < N; i++) { const row = new Float64Array(N); for (let j = 0; j < N; j++) { const v = g(xs[i], ys[j]); row[j] = v; flat.push(v); } G.push(row); }
  gridCache = { key, N, xs, ys, G, zr: zRange(flat) };
  return gridCache;
}
function contourSegs(G, xs, ys, L, valid) {
  const segs = [], nx = xs.length, ny = ys.length;
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) {
    const a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1];
    if (!valid(a) || !valid(b) || !valid(c) || !valid(d)) continue;
    const idx = (a > L ? 1 : 0) | (b > L ? 2 : 0) | (c > L ? 4 : 0) | (d > L ? 8 : 0);
    if (idx === 0 || idx === 15) continue;
    const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1];
    const ip = (v1, v2, p1, p2) => { const t = (L - v1) / (v2 - v1); return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]; };
    const e = {};
    if ((a > L) !== (b > L)) e.b = ip(a, b, [x0, y0], [x1, y0]);
    if ((b > L) !== (c > L)) e.r = ip(b, c, [x1, y0], [x1, y1]);
    if ((c > L) !== (d > L)) e.t = ip(c, d, [x1, y1], [x0, y1]);
    if ((d > L) !== (a > L)) e.l = ip(d, a, [x0, y1], [x0, y0]);
    const ks = Object.keys(e);
    if (ks.length === 2) segs.push([e[ks[0]], e[ks[1]]]);
    else if (ks.length === 4) {
      const mid = (a + b + c + d) / 4;
      if ((mid > L) === (a > L)) { segs.push([e.b, e.r]); segs.push([e.t, e.l]); }
      else { segs.push([e.l, e.b]); segs.push([e.r, e.t]); }
    }
  }
  return segs;
}
const TOP_L = mix(RGB.plaster, RGB.white, 0.6), TOP_D = mix(RGB.plaster, RGB.slate, 0.62);
const BOT_L = mix(RGB.ruling, RGB.plaster, 0.55), BOT_D = mix(RGB.ruling, RGB.slate, 0.55);
const LIGHT = (() => { const v = [-0.45, 0.8, -0.4], n = Math.hypot(v[0], v[1], v[2]); return v.map(x => x / n); })();

function drawSurf() {
  const cv = $('#surf');
  const { ctx, W, H } = setupCanvas(cv);
  const gd = getGrid(), zr = gd.zr, d = state.dom;
  updateViewRead();
  if (!zr) {
    ctx.fillStyle = C.madder; ctx.font = 'italic 17px ' + FT; ctx.textAlign = 'center';
    ctx.fillText('Nothing finite to draw in this domain.', W / 2, H / 2);
    $('#cap-surf').textContent = 'Fig. 1. The function has no finite values on this grid. Try another domain.';
    return;
  }
  const { N, xs, ys, G } = gd;
  const ZH = 0.72, zF = -ZH;
  const xm = (d.x0 + d.x1) / 2, xh = (d.x1 - d.x0) / 2, ym = (d.y0 + d.y1) / 2, yh = (d.y1 - d.y0) / 2;
  const zm = (zr.lo + zr.hi) / 2, zh = (zr.hi - zr.lo) / 2;
  const nX = x => (x - xm) / xh, nY = y => (y - ym) / yh, nZ = z => (z - zm) / zh * ZH;
  const inR = z => isFinite(z) && z >= zr.lo - 1e-12 && z <= zr.hi + 1e-12;
  const cam = makeCam(W, H);

  /* floor */
  const fc = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(p => cam.p(p[0], p[1], zF));
  ctx.fillStyle = 'rgba(255,255,255,.24)';
  ctx.beginPath(); fc.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill();
  const tx = ticks(d.x0, d.x1, 5), ty = ticks(d.y0, d.y1, 5);
  ctx.strokeStyle = rgba(RGB.ruling, 0.30); ctx.lineWidth = 0.7;
  for (const t of tx.list) line(ctx, cam.p(nX(t), -1, zF), cam.p(nX(t), 1, zF));
  for (const t of ty.list) line(ctx, cam.p(-1, nY(t), zF), cam.p(1, nY(t), zF));
  if (state.show.cont) {
    const lv = ticks(zr.lo, zr.hi, 11);
    ctx.strokeStyle = rgba(RGB.ruling, 0.85); ctx.lineWidth = 0.95;
    ctx.beginPath();
    for (const L of lv.list) {
      if (L <= zr.lo || L >= zr.hi) continue;
      for (const s of contourSegs(G, xs, ys, L, inR)) {
        const a = cam.p(nX(s[0][0]), nY(s[0][1]), zF), b = cam.p(nX(s[1][0]), nY(s[1][1]), zF);
        ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
      }
    }
    ctx.stroke();
  }
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1;
  ctx.beginPath(); fc.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke();

  /* z axis at the farthest floor corner */
  let bi = 0; fc.forEach((p, i) => { if (p[2] > fc[bi][2]) bi = i; });
  const BC = [[-1, -1], [1, -1], [1, 1], [-1, 1]][bi];
  const zb = cam.p(BC[0], BC[1], zF), zt = cam.p(BC[0], BC[1], ZH);
  const cen = cam.p(0, 0, zF);
  const showZ = state.view.el < 1.2;
  if (showZ) {
  ctx.strokeStyle = C.ink; ctx.lineWidth = 0.9; line(ctx, zb, zt);
  const tz = ticks(zr.lo, zr.hi, 5), leftSide = zb[0] < cen[0];
  ctx.font = '11.5px ' + FT; ctx.fillStyle = 'rgba(36,30,25,.78)';
  ctx.textAlign = leftSide ? 'right' : 'left'; ctx.textBaseline = 'middle';
  for (const t of tz.list) {
    const p = cam.p(BC[0], BC[1], nZ(t));
    const dx = leftSide ? -1 : 1;
    line(ctx, p, [p[0] + 4 * dx, p[1]]);
    ctx.fillText(fmtTick(t, tz.step), p[0] + 7 * dx, p[1]);
  }
  ctx.fillStyle = C.ink; ctx.textBaseline = 'bottom';
  mathLabel(ctx, state.plate === 'f' ? 'z' : state.plate, zt[0], zt[1] - 8, 19, 'center');
  }

  /* draw list */
  const items = [];
  const P3 = [];
  for (let i = 0; i < N; i++) { const r = []; for (let j = 0; j < N; j++) { const z = G[i][j]; r.push(inR(z) ? cam.p(nX(xs[i]), nY(ys[j]), nZ(z)) : null); } P3.push(r); }
  const { ca, sa, ce, se } = cam;
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < N - 1; j++) {
    const p00 = P3[i][j], p10 = P3[i + 1][j], p11 = P3[i + 1][j + 1], p01 = P3[i][j + 1];
    if (!p00 || !p10 || !p11 || !p01) continue;
    const X0 = nX(xs[i]), X1 = nX(xs[i + 1]), Y0 = nY(ys[j]), Y1 = nY(ys[j + 1]);
    const v1 = [X1 - X0, Y1 - Y0, nZ(G[i + 1][j + 1]) - nZ(G[i][j])];
    const v2 = [X0 - X1, Y1 - Y0, nZ(G[i][j + 1]) - nZ(G[i + 1][j])];
    let nx = v1[1] * v2[2] - v1[2] * v2[1], ny = v1[2] * v2[0] - v1[0] * v2[2], nz = v1[0] * v2[1] - v1[1] * v2[0];
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const nxr = nx * ca - ny * sa, nyr = nx * sa + ny * ca, nup = nz * ce + nyr * se, ndep = nyr * ce - nz * se;
    const dot = nxr * LIGHT[0] + nup * LIGHT[1] + ndep * LIGHT[2];
    const facing = ndep < 0;
    const sh = 0.22 + 0.78 * Math.abs(dot);
    const col = facing ? mix(TOP_D, TOP_L, sh) : mix(BOT_D, BOT_L, sh);
    items.push({ k: 0, d: (p00[2] + p10[2] + p11[2] + p01[2]) / 4, p: [p00, p10, p11, p01], c: 'rgb(' + col.join(',') + ')',
      ex: j % 2 === 0, ey: i % 2 === 0, ex2: j + 1 === N - 1, ey2: i + 1 === N - 1 });
  }

  /* overlays through P */
  const P = state.P, g = F[state.plate], gP = g(P.x, P.y);
  const pushSeg = (a, b, col, lw, dash, bias) => items.push({ k: 1, d: (a[2] + b[2]) / 2 - bias, a, b, col, lw, dash });
  const trace = (dir, col) => {
    const M = 110; let prev = null;
    for (let m = 0; m < M; m++) {
      const t = dir === 'x' ? d.x0 + (d.x1 - d.x0) * m / (M - 1) : d.y0 + (d.y1 - d.y0) * m / (M - 1);
      const x = dir === 'x' ? t : P.x, y = dir === 'x' ? P.y : t, z = g(x, y);
      const cur = inR(z) ? cam.p(nX(x), nY(y), nZ(z)) : null;
      if (cur && prev) pushSeg(prev, cur, col, 2.3, null, 0.05);
      prev = cur;
    }
  };
  if (state.show.traces) { trace('x', C.madder); trace('y', C.ruling); }
  const sl = slopesAt(P.x, P.y);
  const okP = inR(gP);
  if (okP && state.show.plane && isFinite(sl[0]) && isFinite(sl[1])) {
    const Lx = 0.2 * (d.x1 - d.x0), Ly = 0.2 * (d.y1 - d.y0), n = 6;
    const pt = (u, v) => { const x = P.x + u * Lx, y = P.y + v * Ly; return cam.p(nX(x), nY(y), nZ(gP + sl[0] * u * Lx + sl[1] * v * Ly)); };
    /* ruled like the surface, so it reads as an engraved plane rather than a tinted overlay */
    const rule = (f, lw, col) => { for (let m = 0; m < 10; m++) { const a = f(-1 + 2 * m / 10), b = f(-1 + 2 * (m + 1) / 10); pushSeg(a, b, col, lw, null, 0.04); } };
    for (let r = 1; r < n * 2; r++) {
      const c = -1 + r / n;
      rule(t => pt(t, c), 0.8, rgba(RGB.brass, 0.85));
      rule(t => pt(c, t), 0.8, rgba(RGB.brass, 0.85));
    }
    rule(t => pt(t, -1), 1.6, C.brass); rule(t => pt(t, 1), 1.6, C.brass); rule(t => pt(-1, t), 1.6, C.brass); rule(t => pt(1, t), 1.6, C.brass);
  }
  if (okP && state.show.tan) {
    const L = 0.24;
    const tl = (dir, s, col) => {
      if (!isFinite(s)) return;
      const span = dir === 'x' ? (d.x1 - d.x0) : (d.y1 - d.y0);
      for (let m = 0; m < 10; m++) {
        const ts = [-L + 2 * L * m / 10, -L + 2 * L * (m + 1) / 10].map(u => u * span);
        const ps = ts.map(t => dir === 'x' ? cam.p(nX(P.x + t), nY(P.y), nZ(gP + s * t)) : cam.p(nX(P.x), nY(P.y + t), nZ(gP + s * t)));
        pushSeg(ps[0], ps[1], col, 1.5, [5, 3], 0.07);
      }
    };
    tl('x', sl[0], C.ink); tl('y', sl[1], C.ink);
  }
  if (okP) {
    const pp = cam.p(nX(P.x), nY(P.y), nZ(gP)), pf = cam.p(nX(P.x), nY(P.y), zF);
    for (let m = 0; m < 8; m++) {
      const z0 = zF + (nZ(gP) - zF) * m / 8, z1 = zF + (nZ(gP) - zF) * (m + 1) / 8;
      pushSeg(cam.p(nX(P.x), nY(P.y), z0), cam.p(nX(P.x), nY(P.y), z1), 'rgba(36,30,25,.55)', 0.9, [2, 3], 0.02);
    }
    items.push({ k: 3, d: pp[2] - 0.25, p: pp });
    items.push({ k: 4, d: pf[2] - 0.01, p: pf });
  }

  items.sort((a, b) => b.d - a.d);
  ctx.lineJoin = 'round';
  for (const it of items) {
    if (it.k === 0 || it.k === 2) {
      const p = it.p;
      ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[1][0], p[1][1]); ctx.lineTo(p[2][0], p[2][1]); ctx.lineTo(p[3][0], p[3][1]); ctx.closePath();
      ctx.fillStyle = it.c; ctx.fill();
      if (it.k === 0) {
        ctx.strokeStyle = it.c; ctx.lineWidth = 0.7; ctx.setLineDash([]); ctx.stroke();
        ctx.strokeStyle = 'rgba(36,30,25,.52)'; ctx.lineWidth = 0.55;
        ctx.beginPath();
        if (it.ex) { ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[1][0], p[1][1]); }
        if (it.ey) { ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(p[3][0], p[3][1]); }
        if (it.ex2) { ctx.moveTo(p[3][0], p[3][1]); ctx.lineTo(p[2][0], p[2][1]); }
        if (it.ey2) { ctx.moveTo(p[1][0], p[1][1]); ctx.lineTo(p[2][0], p[2][1]); }
        ctx.stroke();
      }
    } else if (it.k === 1) {
      ctx.strokeStyle = it.col; ctx.lineWidth = it.lw; ctx.setLineDash(it.dash || []);
      ctx.beginPath(); ctx.moveTo(it.a[0], it.a[1]); ctx.lineTo(it.b[0], it.b[1]); ctx.stroke();
      ctx.setLineDash([]);
    } else if (it.k === 3) {
      ctx.fillStyle = C.brass; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(it.p[0], it.p[1], 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.ink; ctx.textBaseline = 'bottom';
      mathLabel(ctx, 'P', it.p[0] + 8, it.p[1] - 4, 17, 'left');
    } else if (it.k === 4) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1;
      line(ctx, [it.p[0] - 4, it.p[1]], [it.p[0] + 4, it.p[1]]); line(ctx, [it.p[0], it.p[1] - 3], [it.p[0], it.p[1] + 3]);
    }
  }

  /* x and y scales along the nearer floor edges */
  const placed = [];
  const axisLabels = (dir) => {
    const edges = dir === 'x' ? [-1, 1] : [-1, 1];
    let best = null;
    for (const e of edges) {
      const m = dir === 'x' ? cam.p(0, e, zF) : cam.p(e, 0, zF);
      if (!best || m[2] < best.d) best = { e, d: m[2] };
    }
    const tk = dir === 'x' ? tx : ty;
    ctx.font = '11.5px ' + FT; ctx.fillStyle = 'rgba(36,30,25,.78)'; ctx.strokeStyle = C.ink; ctx.lineWidth = 0.9;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const t of tk.list) {
      const p = dir === 'x' ? cam.p(nX(t), best.e, zF) : cam.p(best.e, nY(t), zF);
      const o = dir === 'x' ? cam.p(nX(t), best.e * 1.13, zF) : cam.p(best.e * 1.13, nY(t), zF);
      const vx = o[0] - p[0], vy = o[1] - p[1], vl = Math.hypot(vx, vy) || 1;
      line(ctx, p, [p[0] + vx / vl * 4, p[1] + vy / vl * 4]);
      const lx = p[0] + vx / vl * 15, ly = p[1] + vy / vl * 13;
      if (placed.some(q => Math.hypot(q[0] - lx, q[1] - ly) < 22)) continue;
      placed.push([lx, ly]);
      ctx.fillText(fmtTick(t, tk.step), lx, ly);
    }
    const mid = dir === 'x' ? cam.p(0, best.e, zF) : cam.p(best.e, 0, zF);
    const out = dir === 'x' ? cam.p(0, best.e * 1.4, zF) : cam.p(best.e * 1.4, 0, zF);
    const vx = out[0] - mid[0], vy = out[1] - mid[1], vl = Math.hypot(vx, vy) || 1;
    ctx.fillStyle = C.ink;
    mathLabel(ctx, dir, mid[0] + vx / vl * 36, mid[1] + vy / vl * 32, 20, 'center');
  };
  axisLabels('x'); axisLabels('y');

  /* caption */
  const pt = plateTex(state.plate);
  const capTex = state.plate === 'f' ? 'z = ' + E.tex(state.A.f) : 'z = ' + pt + ' = ' + E.tex(state.A[state.plate].res);
  const dTex = fmtTex(d.x0) + '\\le x\\le ' + fmtTex(d.x1) + ',\\; ' + fmtTex(d.y0) + '\\le y\\le ' + fmtTex(d.y1);
  $('#cap-surf').innerHTML = '<span class="fig">Fig. 1.</span> ' + texHTML(capTex, false, E.plain(state.A.f)) + ' over ' + texHTML(dTex + '.') + ' ' +
    (zr.clipped ? 'Heights clipped to ' + fmt(zr.lo, 3) + ' … ' + fmt(zr.hi, 3) + '; the gaps are where the surface leaves that band or is undefined.' :
      'Heights ' + fmt(zr.lo, 3) + ' to ' + fmt(zr.hi, 3) + '.') +
    (state.show.traces ? ' Red: section through P along x. Green: along y.' : '');
}
function updateViewRead() {
  const v = state.view;
  const deg = r => Math.round(((r * 180 / Math.PI) % 360 + 540) % 360 - 180);
  $('#view-read').textContent = 'azimuth ' + deg(v.az) + '°, elevation ' + Math.round(v.el * 180 / Math.PI) + '°';
}

/* --------------------------------------------------------- plan (Fig. 2) */
let planMap = null;
function drawPlan() {
  const cv = $('#plan');
  const { ctx, W, H } = setupCanvas(cv);
  const d = state.dom, g = F[state.plate];
  const m = { l: 46, r: 14, t: 14, b: 36 };
  const sx = d.x1 - d.x0, sy = d.y1 - d.y0;
  const s = Math.min((W - m.l - m.r) / sx, (H - m.t - m.b) / sy);
  const pw = sx * s, ph = sy * s;
  const ox = m.l + (W - m.l - m.r - pw) / 2, oy = m.t + (H - m.t - m.b - ph) / 2;
  const X = x => ox + (x - d.x0) * s, Y = y => oy + ph - (y - d.y0) * s;
  planMap = { ox, oy, pw, ph, s, d };
  const M = 96, xs = lin(d.x0, d.x1, M), ys = lin(d.y0, d.y1, M), G = [], flat = [];
  for (let i = 0; i < M; i++) { const r = new Float64Array(M); for (let j = 0; j < M; j++) { r[j] = g(xs[i], ys[j]); flat.push(r[j]); } G.push(r); }
  const zr = zRange(flat);
  if (zr) {
    const off = document.createElement('canvas'); off.width = M; off.height = M;
    const oc = off.getContext('2d'), img = oc.createImageData(M, M);
    const lo = mix(RGB.plaster, RGB.white, 0.6), hi = mix(RGB.plaster, RGB.brass, 0.5);
    for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
      const v = G[i][j], o = ((M - 1 - j) * M + i) * 4;
      if (!isFinite(v) || v < zr.lo || v > zr.hi) { img.data[o + 3] = 0; continue; }
      const t = (v - zr.lo) / (zr.hi - zr.lo), c = mix(lo, hi, t);
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
    oc.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, ox - s * sx / (2 * (M - 1)), oy - s * sy / (2 * (M - 1)), pw * M / (M - 1), ph * M / (M - 1));
  }
  ctx.save(); ctx.beginPath(); ctx.rect(ox, oy, pw, ph); ctx.clip();
  const tx = ticks(d.x0, d.x1, 6), ty = ticks(d.y0, d.y1, 6);
  const minor = (tk, lo, hi, f) => { const st = tk.step / 5; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) f(v); };
  ctx.strokeStyle = rgba(RGB.ruling, 0.2); ctx.lineWidth = 0.5;
  minor(tx, d.x0, d.x1, v => line(ctx, [X(v), oy], [X(v), oy + ph]));
  minor(ty, d.y0, d.y1, v => line(ctx, [ox, Y(v)], [ox + pw, Y(v)]));
  ctx.strokeStyle = rgba(RGB.ruling, 0.5); ctx.lineWidth = 0.8;
  for (const v of tx.list) line(ctx, [X(v), oy], [X(v), oy + ph]);
  for (const v of ty.list) line(ctx, [ox, Y(v)], [ox + pw, Y(v)]);
  if (zr) {
    const lv = ticks(zr.lo, zr.hi, 13);
    const inR = z => isFinite(z) && z >= zr.lo && z <= zr.hi;
    ctx.strokeStyle = 'rgba(36,30,25,.72)'; ctx.lineWidth = 0.85;
    ctx.beginPath();
    for (const L of lv.list) {
      if (L <= zr.lo || L >= zr.hi) continue;
      for (const sg of contourSegs(G, xs, ys, L, inR)) { ctx.moveTo(X(sg[0][0]), Y(sg[0][1])); ctx.lineTo(X(sg[1][0]), Y(sg[1][1])); }
    }
    ctx.stroke();
    if (lv.list.indexOf(0) >= 0 && 0 > zr.lo && 0 < zr.hi) {
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath();
      for (const sg of contourSegs(G, xs, ys, 0, inR)) { ctx.moveTo(X(sg[0][0]), Y(sg[0][1])); ctx.lineTo(X(sg[1][0]), Y(sg[1][1])); }
      ctx.stroke();
    }
  }
  const P = state.P;
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = C.madder; line(ctx, [ox, Y(P.y)], [ox + pw, Y(P.y)]);
  ctx.strokeStyle = C.ruling; line(ctx, [X(P.x), oy], [X(P.x), oy + ph]);
  const sl = slopesAt(P.x, P.y), gm = Math.hypot(sl[0], sl[1]);
  let gradNote = '';
  if (isFinite(gm) && gm > 1e-10) {
    const Lp = 0.2 * Math.min(pw, ph), ux = sl[0] / gm, uy = sl[1] / gm;
    const px = X(P.x), py = Y(P.y), qx = px + Lp * ux, qy = py - Lp * uy;
    ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2;
    ctx.strokeStyle = C.madder; line(ctx, [px, py], [qx, py]);
    ctx.strokeStyle = C.ruling; line(ctx, [qx, py], [qx, qy]);
    ctx.setLineDash([]);
    ctx.strokeStyle = C.brass; ctx.fillStyle = C.brass; ctx.lineWidth = 2.4;
    arrow(ctx, px, py, qx, qy, 10);
    ctx.font = '17px ' + FT; ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('∇', qx + 6 * Math.sign(ux || 1), qy - 6);
    gradNote = 'Brass arrow: ' + nw(texHTML('\\nabla ' + plateTex(state.plate) + ' = (' + fmtTex(sl[0]) + ',\\ ' + fmtTex(sl[1]) + ')') + ',') +
      ' fixed length, legs along the two partial derivatives, square to the level curves.';
  } else if (isFinite(gm)) {
    gradNote = 'Both slopes vanish at P: a stationary point, so no arrow.';
  }
  ctx.fillStyle = C.brass; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(X(P.x), Y(P.y), 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(ox, oy, pw, ph);
  ctx.fillStyle = 'rgba(36,30,25,.78)'; ctx.font = '11.5px ' + FT;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (const v of tx.list) { line(ctx, [X(v), oy + ph], [X(v), oy + ph + 4]); ctx.fillText(fmtTick(v, tx.step), X(v), oy + ph + 6); }
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (const v of ty.list) { line(ctx, [ox - 4, Y(v)], [ox, Y(v)]); ctx.fillText(fmtTick(v, ty.step), ox - 7, Y(v)); }
  ctx.fillStyle = C.ink; ctx.textBaseline = 'top';
  mathLabel(ctx, 'x', ox + pw, oy + ph + 18, 18, 'right');
  mathLabel(ctx, 'y', ox - 30, oy - 2, 18, 'left');
  $('#cap-plan').innerHTML = '<span class="fig">Fig. 2.</span> Plan from above. Level curves ' +
    nw(texHTML(plateTex(state.plate) + '=\\text{const}') + ',') + ' shaded darker where higher' + (zr && zr.lo < 0 && zr.hi > 0 ? ', zero level heavy' : '') + '. ' + gradNote + ' <b>Click or drag here to move P.</b>';
}

/* ------------------------------------------------------ sections (3, 4) */
function drawTrace(dir) {
  const cv = $(dir === 'x' ? '#trx' : '#try');
  const { ctx, W, H } = setupCanvas(cv);
  const d = state.dom, P = state.P, g = F[state.plate];
  const m = { l: 50, r: 16, t: 16, b: 32 };
  const t0 = dir === 'x' ? d.x0 : d.y0, t1 = dir === 'x' ? d.x1 : d.y1, tP = dir === 'x' ? P.x : P.y;
  const M = 260, ts = lin(t0, t1, M), vs = ts.map(t => dir === 'x' ? g(t, P.y) : g(P.x, t));
  const zr = zRange(vs);
  const col = dir === 'x' ? C.madder : C.ruling;
  const pw = W - m.l - m.r, ph = H - m.t - m.b;
  const cap = $(dir === 'x' ? '#cap-trx' : '#cap-try');
  const num = dir === 'x' ? 3 : 4;
  const pt = plateTex(state.plate);
  if (!zr) { cap.innerHTML = '<span class="fig">Fig. ' + num + '.</span> No finite values along this section.'; return; }
  const pad = (zr.hi - zr.lo) * 0.08, zlo = zr.lo - pad, zhi = zr.hi + pad;
  const X = t => m.l + (t - t0) / (t1 - t0) * pw, Y = z => m.t + (1 - (z - zlo) / (zhi - zlo)) * ph;
  const tt = ticks(t0, t1, 7), tz = ticks(zlo, zhi, 4);
  ctx.save(); ctx.beginPath(); ctx.rect(m.l, m.t, pw, ph); ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(m.l, m.t, pw, ph);
  ctx.strokeStyle = rgba(RGB.ruling, 0.18); ctx.lineWidth = 0.5;
  const st = tt.step / 5, sz = tz.step / 5;
  for (let v = Math.ceil(t0 / st) * st; v <= t1; v += st) line(ctx, [X(v), m.t], [X(v), m.t + ph]);
  for (let v = Math.ceil(zlo / sz) * sz; v <= zhi; v += sz) line(ctx, [m.l, Y(v)], [m.l + pw, Y(v)]);
  ctx.strokeStyle = rgba(RGB.ruling, 0.48); ctx.lineWidth = 0.8;
  for (const v of tt.list) line(ctx, [X(v), m.t], [X(v), m.t + ph]);
  for (const v of tz.list) line(ctx, [m.l, Y(v)], [m.l + pw, Y(v)]);
  if (zlo < 0 && zhi > 0) { ctx.strokeStyle = 'rgba(36,30,25,.55)'; ctx.lineWidth = 1; line(ctx, [m.l, Y(0)], [m.l + pw, Y(0)]); }
  ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
  ctx.beginPath(); let pen = false;
  for (let i = 0; i < M; i++) {
    const v = vs[i];
    if (!isFinite(v) || v < zr.lo || v > zr.hi) { pen = false; continue; }
    if (pen) ctx.lineTo(X(ts[i]), Y(v)); else { ctx.moveTo(X(ts[i]), Y(v)); pen = true; }
  }
  ctx.stroke();
  const gP = g(P.x, P.y), sl = slopesAt(P.x, P.y)[dir === 'x' ? 0 : 1];
  if (isFinite(gP) && isFinite(sl)) {
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.setLineDash([6, 4]);
    line(ctx, [X(t0), Y(gP + sl * (t0 - tP))], [X(t1), Y(gP + sl * (t1 - tP))]);
    ctx.setLineDash([]);
    const run = 0.1 * (t1 - t0) * (tP + 0.1 * (t1 - t0) > t1 ? -1 : 1);
    ctx.lineWidth = 0.9; ctx.strokeStyle = C.ink;
    line(ctx, [X(tP), Y(gP)], [X(tP + run), Y(gP)]);
    line(ctx, [X(tP + run), Y(gP)], [X(tP + run), Y(gP + sl * run)]);
    ctx.fillStyle = C.brass; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(X(tP), Y(gP), 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.strokeRect(m.l, m.t, pw, ph);
  ctx.fillStyle = 'rgba(36,30,25,.78)'; ctx.font = '11.5px ' + FT; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (const v of tt.list) { line(ctx, [X(v), m.t + ph], [X(v), m.t + ph + 4]); ctx.fillText(fmtTick(v, tt.step), X(v), m.t + ph + 6); }
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  for (const v of tz.list) { line(ctx, [m.l - 4, Y(v)], [m.l, Y(v)]); ctx.fillText(fmtTick(v, tz.step), m.l - 7, Y(v)); }
  ctx.fillStyle = C.ink; ctx.textBaseline = 'bottom';
  mathLabel(ctx, dir, m.l + pw - 6, m.t + ph - 5, 17, 'right');
  ctx.textBaseline = 'top';
  mathLabel(ctx, state.plate === 'f' ? 'z' : state.plate, m.l + 7, m.t + 4, 17, 'left');
  const other = dir === 'x' ? 'y' : 'x', fixed = dir === 'x' ? P.y : P.x;
  const slopeName = SLOPES[state.plate] ? LAB[SLOPES[state.plate][dir === 'x' ? 0 : 1]] : '\\partial ' + pt + '/\\partial ' + dir;
  const at = '(' + fmtTex(P.x) + ',\\ ' + fmtTex(P.y) + ')';
  cap.innerHTML = '<span class="fig">Fig. ' + num + '.</span> Section ' + nw(texHTML(other + ' = ' + fmtTex(fixed)) + ',') + ' the curve ' +
    nw(texHTML('z = ' + pt + (dir === 'x' ? '(x,\\ ' + fmtTex(fixed) + ')' : '(' + fmtTex(fixed) + ',\\ y)')) + '.') +
    ' Dashed tangent at P, slope ' + nw(texHTML(slopeName + at + ' = ' + (isFinite(sl) ? fmtTex(sl) : '\\text{undefined}')) + '.');
}

/* ------------------------------------------------------------ probe */
function fdVal(k, x, y) {
  const f = F.f, h = 1e-4, q = 1e-3;
  switch (k) {
    case 'f': return f(x, y);
    case 'fx': return (f(x + h, y) - f(x - h, y)) / (2 * h);
    case 'fy': return (f(x, y + h) - f(x, y - h)) / (2 * h);
    case 'fxx': return (f(x + q, y) - 2 * f(x, y) + f(x - q, y)) / (q * q);
    case 'fyy': return (f(x, y + q) - 2 * f(x, y) + f(x, y - q)) / (q * q);
    default: return (f(x + q, y + q) - f(x + q, y - q) - f(x - q, y + q) + f(x - q, y - q)) / (4 * q * q);
  }
}
function renderProbe() {
  const P = state.P, rows = [];
  const fP = F.f(P.x, P.y);
  let anyBad = false;
  for (const k of KEYS) {
    const a = F[k](P.x, P.y), b = fdVal(k, P.x, P.y);
    let verdict = '';
    if (k !== 'f') {
      const tol = (k.length === 2 ? 2e-5 : 5e-4) * Math.max(1, Math.abs(a), Math.abs(fP));
      const ok = isFinite(a) && isFinite(b) && Math.abs(a - b) <= tol;
      if (!ok && (isFinite(a) || isFinite(b))) anyBad = true;
      verdict = !isFinite(a) && !isFinite(b) ? '<span>—</span>' : ok ? '<span class="ok" title="agrees">✓</span>' : '<span class="bad" title="disagrees">✗</span>';
    }
    rows.push('<tr><td>' + texHTML(LAB[k], false, PLAIN[k]) + '</td><td class="r">' + fmt(a, 6) + '</td><td class="r">' + (k === 'f' ? '' : fmt(b, 6)) + '</td><td>' + verdict + '</td></tr>');
  }
  $('#vals').innerHTML = '<thead><tr><th></th><th class="r">formula</th><th class="r">difference quotient</th><th></th></tr></thead><tbody>' + rows.join('') + '</tbody>' +
    (anyBad ? '<caption style="caption-side:bottom;text-align:left;font-size:12.5px;color:var(--madder);padding-top:6px">A mismatch right next to a point where f is undefined is expected: the difference quotient straddles the gap.</caption>' : '');
  const fx = F.fx(P.x, P.y), fy = F.fy(P.x, P.y), fxx = F.fxx(P.x, P.y), fyy = F.fyy(P.x, P.y), fxy = F.fxy(P.x, P.y);
  const Dh = fxx * fyy - fxy * fxy;
  const scale = Math.max(1, Math.abs(fP));
  let html;
  if (![fP, fx, fy].every(isFinite)) html = 'f or its slopes are undefined at P.';
  else if (Math.abs(fx) < 1e-7 * scale && Math.abs(fy) < 1e-7 * scale) {
    let kind;
    if (!isFinite(Dh)) kind = 'the second derivatives are undefined, so the test cannot be applied';
    else if (Math.abs(Dh) < 1e-9 * scale) kind = 'so the second-derivative test says nothing';
    else if (Dh < 0) kind = 'negative, so P is a <b>saddle point</b>';
    else kind = 'positive and ' + texHTML('f_{xx}' + (fxx > 0 ? '>' : '<') + '0') + ', so P is a <b>local ' + (fxx > 0 ? 'minimum' : 'maximum') + '</b>';
    html = (state.plate === 'f' ? '' : 'For f itself: ') + '<b>stationary point.</b> ' + texHTML('f_x = f_y = 0') + ' here and ' + nw(texHTML('D = f_{xx}f_{yy}-f_{xy}^2 = ' + fmtTex(Dh)) + ',') + ' ' + kind + '.';
  } else {
    const sgn = v => (v < 0 ? '-' : '+') + fmtTex(Math.abs(v));
    const xp = P.x === 0 ? 'x' : '(x ' + (P.x < 0 ? '+' : '-') + ' ' + fmtTex(Math.abs(P.x)) + ')';
    const yp = P.y === 0 ? 'y' : '(y ' + (P.y < 0 ? '+' : '-') + ' ' + fmtTex(Math.abs(P.y)) + ')';
    html = (state.plate === 'f' ? 'Tangent plane at P: ' : 'For f itself, the tangent plane at P is ') + nw(texHTML('z = ' + fmtTex(fP) + ' ' + sgn(fx) + xp + ' ' + sgn(fy) + yp) + '.') +
      ' The slopes are not both zero, so P is not a stationary point; ' + nw(texHTML('|\\nabla f| = ' + fmtTex(Math.hypot(fx, fy))) + '.');
  }
  $('#nature').innerHTML = html;
}

/* --------------------------------------------------------- the board */
function renderIndex() {
  const A = state.A, ol = $('#d-index');
  ol.innerHTML = '';
  for (const m of DER) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(state.sel === m.k));
    b.innerHTML = '<span class="lab">' + texHTML(LAB[m.k] + ' = ' + m.leib, false, PLAIN[m.k]) + '</span><span class="res">' + texHTML('\\displaystyle = ' + E.tex(A[m.k].res), false, E.plain(A[m.k].res)) + '</span>';
    b.addEventListener('click', () => { state.sel = m.k; $$('#d-index button').forEach(x => x.setAttribute('aria-selected', 'false')); b.setAttribute('aria-selected', 'true'); renderWorking(); });
    li.appendChild(b); ol.appendChild(li);
  }
}
function renderChecks() {
  const A = state.A, d = state.dom;
  let maxd = 0, n = 0;
  for (let t = 0; t < 80 && n < 16; t++) {
    const x = d.x0 + Math.random() * (d.x1 - d.x0), y = d.y0 + Math.random() * (d.y1 - d.y0);
    const a = F.fxy(x, y), b = F.fyx(x, y);
    if (!isFinite(a) || !isFinite(b)) continue;
    n++; maxd = Math.max(maxd, Math.abs(a - b) / Math.max(1, Math.abs(a)));
  }
  const numOk = n > 0 && maxd < 1e-9;
  let mixed;
  if (A.mixedSame) mixed = '<span class="ok">✓</span> ' + texHTML('f_{xy} = f_{yx}') + '. Worked separately, they simplify to the same expression' + (n ? (maxd === 0 ? ' and agree to the last digit at ' + n + ' random points.' : '; at ' + n + ' random points they differ by at most ' + fmt(maxd, 2) + '.') : '.');
  else if (numOk) mixed = '<span class="ok">✓</span> ' + texHTML('f_{xy} = f_{yx}') + ' numerically at ' + n + ' random points (max relative difference ' + fmt(maxd, 2) + '), though the printed forms differ.';
  else mixed = '<span class="bad">✗</span> ' + texHTML('f_{xy}') + ' and ' + texHTML('f_{yx}') + ' differ (max ' + fmt(maxd, 3) + ' over ' + n + ' points). Check the working.';
  const lapZero = A.lap.t === 'n' && A.lap.n === 0;
  const lap = 'Laplacian: ' + texHTML('\\displaystyle f_{xx} + f_{yy} = ' + E.tex(A.lap), false, E.plain(A.lap)) + (lapZero ? '. <span class="ok">f is harmonic.</span>' : '.');
  $('#checks').innerHTML = '<p>' + mixed + '</p><p style="overflow-x:auto">' + lap + '</p>';
}
function stepHTML(st, depth, lhsLabel) {
  const v = st.v;
  const lhs = (lhsLabel ? lhsLabel + ' = ' : '') + '\\frac{\\partial}{\\partial ' + v + '}\\left(' + E.tex(st.u) + '\\right)';
  let html = '<div class="step">';
  if (st.trivial) {
    html += '<div class="one">' + texHTML(lhs + ' = ' + E.tex(st.res)) + '<span class="why">' + esc(st.title) + '</span></div>';
  } else {
    const ls = [];
    for (const n of st.lines) { const t = E.tex(n); if (!ls.length || ls[ls.length - 1] !== t) ls.push(t); }
    html += '<div class="rule">' + esc(st.title) + (st.ruleTex ? '<span class="rt">' + texHTML(st.ruleTex) + '</span>' : '') + '</div>';
    html += '<div class="eq">' + texHTML('\\begin{aligned}' + lhs + ' &= ' + ls.join(' \\\\ &= ') + '\\end{aligned}', true) + '</div>';
  }
  const subs = st.sub.filter(s => !(s.kind === 'var'));
  if (subs.length) {
    const inner = '<ol class="subs">' + subs.map(s => '<li>' + stepHTML(s, depth + 1) + '</li>').join('') + '</ol>';
    if (depth >= 1 && subs.some(s => !s.trivial)) html += '<details class="inner"><summary>Inner working (' + subs.length + (subs.length === 1 ? ' step' : ' steps') + ')</summary>' + inner + '</details>';
    else html += inner;
  }
  return html + '</div>';
}
function renderWorking() {
  const A = state.A, m = DER.find(x => x.k === state.sel);
  const of = m.of === 'f' ? A.f : A[m.of].res;
  const ofLab = m.of === 'f' ? 'f' : LAB[m.of];
  let html = '<p class="w-intro">' + richText('Differentiate $' + ofLab + '$ with respect to $' + m.v + '$, treating $' + m.hold + '$ as a constant.') + '</p>';
  html += '<div class="w-head">' + texHTML(LAB[m.k] + ' = ' + m.leib + ' = \\frac{\\partial}{\\partial ' + m.v + '}\\left(' + ofLab + '\\right),\\qquad ' + ofLab + ' = ' + E.tex(of), true) + '</div>';
  html += stepHTML(A[m.k].step, 0, LAB[m.k]);
  html += '<div class="step" style="margin-top:14px"><div class="rule">Result</div><div class="eq">' + texHTML('\\boxed{' + LAB[m.k] + ' = ' + E.tex(A[m.k].res) + '}', true) + '</div></div>';
  $('#work').innerHTML = html;
}

/* ------------------------------------------------------------- ledger */
function richText(str) {
  return str.split('$').map((part, i) => i % 2 ? texHTML(part) : esc(part)).join('');
}
function renderLedger() {
  const tb = $('#ledger-table tbody');
  let total = 0, passed = 0, symb = 0;
  const rows = [];
  const tilt = [-2.2, 1.4, -0.8, 2.0, -1.6, 0.9];
  LEDGER.forEach((L, li) => {
    const sp = SPEC.find(s => s.no === L.no);
    let A;
    try { A = E.analyse(sp.src); } catch (e) { return; }
    const d = sp.dom;
    const res = L.claims.map(c => {
      const eng = c.d === 'lap' ? A.lap : A[c.d].res;
      const hand = E.parse(c.hand);
      const diff = E.nice({ t: '+', a: [eng, { t: '*', a: [E.N(-1), hand] }] });
      const symZero = diff.t === 'n' && diff.n === 0;
      const fe = E.compile(eng), fh = E.compile(hand);
      let maxd = 0, n = 0;
      for (let t = 0; t < 200 && n < 12; t++) {
        const e = { x: d[0] + Math.random() * (d[1] - d[0]), y: d[2] + Math.random() * (d[3] - d[2]), a: 0.5 + Math.random() * 1.5 };
        const a = fe(e), b = fh(e);
        if (!isFinite(a) || !isFinite(b)) continue;
        n++; maxd = Math.max(maxd, Math.abs(a - b) / Math.max(1, Math.abs(b)));
      }
      const ok = n >= 6 && maxd < 1e-9;
      total++; if (ok) passed++; if (symZero) symb++;
      return { c, eng, diff, symZero, maxd, n, ok };
    });
    const good = res.filter(r => r.ok).length;
    res.forEach((r, ci) => {
      let tr = '<tr' + (ci === 0 ? ' class="first"' : '') + '>';
      if (ci === 0) {
        tr += '<td class="pno" rowspan="' + res.length + '">' + L.no + '</td>';
        tr += '<td class="stmt" rowspan="' + res.length + '">' + richText(L.stmt) + '<br><button class="btn small" data-load="' + L.no + '">Open on the plate</button><br>' +
          '<span class="stamp ' + (good === res.length ? 'ok' : 'bad') + '" style="transform:rotate(' + tilt[li % tilt.length] + 'deg)">' + good + ' of ' + res.length + ' agree</span></td>';
      }
      const dTex = r.symZero ? '0' : E.tex(r.diff);
      tr += '<td>' + texHTML(r.c.lab) + '</td><td class="ans">' + texHTML('\\displaystyle ' + r.c.tex) + '</td><td class="ans">' + texHTML('\\displaystyle ' + E.tex(r.eng), false, E.plain(r.eng)) + '</td>' +
        '<td class="chk"><b class="' + (r.ok ? '' : 'bad') + '">' + (r.ok ? '✓' : '✗') + '</b> ' +
        (r.symZero ? 'simplifies to exactly 0' : 'does not simplify to 0') +
        '<br>' + r.n + ' random points: ' + (r.maxd === 0 ? 'equal to the last digit' : 'max |Δ| ' + fmt(r.maxd, 2)) + '</td></tr>';
      rows.push(tr);
    });
  });
  tb.innerHTML = rows.join('');
  const rest = total - symb;
  $('#ledger-sum').innerHTML = '<b>' + passed + ' of ' + total + '</b> claims agree with the hand-worked answers. ' +
    (rest === 0 ? 'Every difference simplifies to exactly 0.' : symb + ' differences simplify to 0; the other ' + rest + ' agree only numerically.') +
    ' The constant <i>a</i> in problem 1 is drawn at random for each numerical check.';
  $$('[data-load]').forEach(b => b.addEventListener('click', () => { loadSpecimen(+b.dataset.load); $('#plate').scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
}

/* ----------------------------------------------------------- specimens */
function renderSpecimens() {
  const ol = $('#spec-list');
  ol.innerHTML = '';
  for (const s of SPEC) {
    let tex = s.src;
    try { tex = E.tex(E.parse(s.src)); } catch (e) { /* keep text */ }
    const li = document.createElement('li');
    li.innerHTML = '<button data-spec="' + s.no + '"><span class="no">No. ' + s.no + '</span><span>' + texHTML(tex, false, s.src) + '<span class="tag">' + esc(s.tag) + '</span></span></button>';
    li.querySelector('button').addEventListener('click', () => loadSpecimen(s.no));
    ol.appendChild(li);
  }
}
function markSpecimen() { $$('#spec-list button').forEach(b => b.setAttribute('aria-current', String(+b.dataset.spec === state.spec))); }
function setDomainInputs() { const d = state.dom; $('#x0').value = d.x0; $('#x1').value = d.x1; $('#y0').value = d.y0; $('#y1').value = d.y1; }
function loadSpecimen(no) {
  const s = SPEC.find(x => x.no === no);
  if (!s) return;
  state.spec = no;
  state.dom = { x0: s.dom[0], x1: s.dom[1], y0: s.dom[2], y1: s.dom[3] };
  state.P = { x: s.P[0], y: s.P[1] };
  if (s.params) Object.assign(state.params, s.params);
  setDomainInputs();
  $('#fin').value = s.src;
  setFunction(s.src, false);
  markSpecimen();
}

/* -------------------------------------------------------------- events */
function bind() {
  let tmr = 0;
  const fin = $('#fin');
  fin.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => setFunction(fin.value, true), 320); });
  fin.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(tmr); setFunction(fin.value, true); } });
  ['x0', 'x1', 'y0', 'y1'].forEach(id => $('#' + id).addEventListener('change', () => {
    const v = { x0: +$('#x0').value, x1: +$('#x1').value, y0: +$('#y0').value, y1: +$('#y1').value };
    if (![v.x0, v.x1, v.y0, v.y1].every(isFinite) || v.x1 <= v.x0 || v.y1 <= v.y0) { setDomainInputs(); return; }
    state.dom = v; gridCache = null; writeHash(); renderNumeric();
  }));
  ['px', 'py'].forEach(id => $('#' + id).addEventListener('change', () => {
    const x = +$('#px').value, y = +$('#py').value;
    if (isFinite(x) && isFinite(y)) { state.P = { x, y }; renderNumeric(); }
  }));
  const pick = $('#plate-pick');
  for (const k of PLATES) {
    const lab = document.createElement('label');
    lab.innerHTML = '<input type="radio" name="plate" value="' + k + '"' + (k === state.plate ? ' checked' : '') + '> ' + texHTML(k === 'f' ? 'f' : LAB[k], false, PLAIN[k]);
    lab.querySelector('input').addEventListener('change', () => { state.plate = k; gridCache = null; renderNumeric(); });
    pick.appendChild(lab);
  }
  [['o-traces', 'traces'], ['o-tan', 'tan'], ['o-plane', 'plane'], ['o-cont', 'cont']].forEach(([id, k]) =>
    $('#' + id).addEventListener('change', e => { state.show[k] = e.target.checked; schedule('surf'); }));
  $$('[data-view]').forEach(b => b.addEventListener('click', () => { Object.assign(state.view, VIEWS[b.dataset.view]); schedule('surf'); }));
  $$('[data-zoom]').forEach(b => b.addEventListener('click', () => { state.view.zoom = Math.min(2.6, Math.max(0.5, state.view.zoom * +b.dataset.zoom)); schedule('surf'); }));

  const surf = $('#surf');
  let drag = null;
  surf.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, az: state.view.az, el: state.view.el }; surf.setPointerCapture(e.pointerId); });
  surf.addEventListener('pointermove', e => {
    if (!drag) return;
    state.view.az = drag.az - (e.clientX - drag.x) * 0.008;
    state.view.el = Math.min(1.5, Math.max(0.02, drag.el + (e.clientY - drag.y) * 0.006));
    schedule('surf');
  });
  const end = () => { drag = null; };
  surf.addEventListener('pointerup', end); surf.addEventListener('pointercancel', end);
  surf.addEventListener('dblclick', () => { Object.assign(state.view, VIEWS.oblique, { zoom: 1 }); schedule('surf'); });
  surf.addEventListener('keydown', e => {
    const st = 5 * Math.PI / 180;
    if (e.key === 'ArrowLeft') state.view.az += st; else if (e.key === 'ArrowRight') state.view.az -= st;
    else if (e.key === 'ArrowUp') state.view.el = Math.min(1.5, state.view.el + st);
    else if (e.key === 'ArrowDown') state.view.el = Math.max(0.02, state.view.el - st);
    else if (e.key === '+' || e.key === '=') state.view.zoom = Math.min(2.6, state.view.zoom * 1.1);
    else if (e.key === '-') state.view.zoom = Math.max(0.5, state.view.zoom / 1.1);
    else return;
    e.preventDefault(); schedule('surf');
  });

  const plan = $('#plan');
  let pdrag = false;
  const setFromPlan = e => {
    if (!planMap) return;
    const r = plan.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top, pm = planMap;
    const x = pm.d.x0 + (mx - pm.ox) / pm.s, y = pm.d.y0 + (pm.oy + pm.ph - my) / pm.s;
    const snap = v => Math.round(v * 100) / 100;
    state.P = { x: snap(x), y: snap(y) };
    renderNumeric();
  };
  plan.addEventListener('pointerdown', e => { pdrag = true; plan.setPointerCapture(e.pointerId); setFromPlan(e); });
  plan.addEventListener('pointermove', e => { if (pdrag) setFromPlan(e); });
  plan.addEventListener('pointerup', () => { pdrag = false; });
  plan.addEventListener('pointercancel', () => { pdrag = false; });

  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => schedule('surf', 'plan', 'trx', 'try'));
    ['#surf', '#plan', '#trx', '#try'].forEach(s => ro.observe($(s)));
  } else window.addEventListener('resize', () => schedule('surf', 'plan', 'trx', 'try'));
}

/* ---------------------------------------------------------------- boot */
function renderStaticMath() {
  $$('.m[data-tex]').forEach(el => putTex(el, el.dataset.tex, el.dataset.display === '1', el.textContent));
}
function boot() {
  renderStaticMath();
  renderSpecimens();
  bind();
  const h = readHash();
  let ok = false;
  if (h) {
    if (h.d) {
      const v = h.d.split(',').map(Number);
      if (v.length === 4 && v.every(isFinite) && v[1] > v[0] && v[3] > v[2]) state.dom = { x0: v[0], x1: v[1], y0: v[2], y1: v[3] };
    }
    state.P = { x: (state.dom.x0 + state.dom.x1) / 2 + 0.3 * (state.dom.x1 - state.dom.x0) / 2, y: (state.dom.y0 + state.dom.y1) / 2 + 0.2 * (state.dom.y1 - state.dom.y0) / 2 };
    setDomainInputs();
    $('#fin').value = h.f;
    ok = setFunction(h.f, true);
  }
  if (!ok) loadSpecimen(1);
  renderLedger();
  if (document.fonts && document.fonts.load) {
    Promise.all(['italic 19px KaTeX_Math', '17px "IM Fell English"', '12px Spectral'].map(f => document.fonts.load(f).catch(() => null)))
      .then(() => document.fonts.ready).then(() => schedule('surf', 'plan', 'trx', 'try'));
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
