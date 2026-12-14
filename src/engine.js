/* Partial derivative engine: parser, canonical simplifier, step-recording
   differentiator, LaTeX + plain printers, numeric compiler.
   Written for the Unit III mini project. No external dependencies. */
(function (root) {
'use strict';

/* ---------------------------------------------------------------- numbers */
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a; }
function lcm(a, b) { return a / gcd(a, b) * b; }
const SAFE = 1e12;
function mk(u) { u._c = true; return u; }
function N(n, d) {
  if (d === undefined) d = 1;
  if (d === 0) return mk({ t: 'n', n: NaN, d: 1 });
  if (!Number.isInteger(n) || !Number.isInteger(d)) return mk({ t: 'n', n: n / d, d: 1 });
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d) || 1; n /= g; d /= g;
  if (Math.abs(n) > SAFE || d > SAFE) return mk({ t: 'n', n: n / d, d: 1 });
  return mk({ t: 'n', n: n === 0 ? 0 : n, d: d });
}
const val = q => q.n / q.d;
const isExact = q => Number.isInteger(q.n) && Number.isInteger(q.d);
const isNum = u => u.t === 'n';
const isZero = u => u.t === 'n' && u.n === 0;
const isOne = u => u.t === 'n' && u.n === 1 && u.d === 1;
function qadd(a, b) { return (isExact(a) && isExact(b)) ? N(a.n * b.d + b.n * a.d, a.d * b.d) : N(val(a) + val(b)); }
function qmul(a, b) { return (isExact(a) && isExact(b)) ? N(a.n * b.n, a.d * b.d) : N(val(a) * val(b)); }
function qneg(a) { return N(-a.n, a.d); }
function qinv(a) { return N(a.d, a.n); }
function qpow(a, k) {
  if (!isExact(a)) return N(Math.pow(val(a), k));
  if (a.n === 0 && k < 0) return null;
  const r = k >= 0 ? N(Math.pow(a.n, k), Math.pow(a.d, k)) : N(Math.pow(a.d, -k), Math.pow(a.n, -k));
  return r;
}
function numFromString(s) {
  if (s.indexOf('.') < 0) return N(parseInt(s, 10));
  const [ip, fp] = s.split('.');
  const d = Math.pow(10, fp.length);
  return N(parseInt((ip || '0') + fp, 10), d);
}
const ZERO = N(0), ONE = N(1), MONE = N(-1), TWO = N(2), HALF = N(1, 2);

/* ---------------------------------------------------------- constructors */
const sym = name => mk({ t: 's', name });
const add = (...a) => ({ t: '+', a });
const mul = (...a) => ({ t: '*', a });
const pow = (b, e) => ({ t: '^', b, e });
const fn = (name, a) => ({ t: 'f', name, a });
const Dop = (v, a) => ({ t: 'D', v, a });
const E_SYM = sym('e');

/* ------------------------------------------------------------- utilities */
function key(u) {
  if (u._k) return u._k;
  let k;
  switch (u.t) {
    case 'n': k = 'n' + u.n + '/' + u.d; break;
    case 's': k = 's' + u.name; break;
    case '^': k = '^(' + key(u.b) + ',' + key(u.e) + ')'; break;
    case '*': k = '*(' + u.a.map(key).join(',') + ')'; break;
    case '+': k = '+(' + u.a.map(key).join(',') + ')'; break;
    case 'f': k = 'f' + u.name + '(' + key(u.a) + ')'; break;
    case 'D': k = 'D' + u.v + '(' + key(u.a) + ')'; break;
    case 'frac': k = 'Q(' + key(u.n) + ',' + key(u.d) + ')'; break;
    default: k = '?';
  }
  u._k = k;
  return k;
}
function size(u) {
  switch (u.t) {
    case 'n': return (isExact(u) && u.d !== 1) ? 2 : 1;
    case 's': return 1;
    case '^': return 1 + size(u.b) + size(u.e);
    case 'f': return 1 + size(u.a);
    case '*': case '+': { let s = 1; for (const x of u.a) s += size(x); return s; }
    default: return 1;
  }
}
function dep(u, v) {
  switch (u.t) {
    case 'n': return false;
    case 's': return u.name === v;
    case '^': return dep(u.b, v) || dep(u.e, v);
    case 'f': return dep(u.a, v);
    case '*': case '+': return u.a.some(x => dep(x, v));
    default: return false;
  }
}
function symbols(u, acc) {
  acc = acc || new Set();
  switch (u.t) {
    case 's': if (u.name !== 'e' && u.name !== 'pi') acc.add(u.name); break;
    case '^': symbols(u.b, acc); symbols(u.e, acc); break;
    case 'f': symbols(u.a, acc); break;
    case '*': case '+': u.a.forEach(x => symbols(x, acc)); break;
  }
  return acc;
}
const baseOf = u => u.t === '^' ? u.b : u;
const expOf = u => u.t === '^' ? u.e : ONE;
function rank(u) {
  const b = baseOf(u), e = expOf(u);
  if (b.t === 'n') return 3;
  if (b.t === 's') {
    if (b.name === 'e') return 3;
    if (b.name === 'pi') return 1;
    return e.t === 'n' ? 2 : 2.5;
  }
  if (b.t === 'f') return 4;
  if (b.t === '+') return 5;
  return 6;
}
function cmpStr(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
function cmpFactor(p, q) {
  const r = rank(p) - rank(q);
  if (r) return r;
  const bp = baseOf(p), bq = baseOf(q);
  if (bp.t === 'f' && bq.t === 'f') return cmpStr(key(bp.a), key(bq.a)) || cmpStr(bp.name, bq.name) || cmpStr(key(p), key(q));
  return cmpStr(key(bp), key(bq)) || cmpStr(key(p), key(q));
}
function splitCoef(u) {
  if (u.t === 'n') return [u, null];
  if (u.t === '*' && u.a[0].t === 'n') {
    const rest = u.a.length === 2 ? u.a[1] : mk({ t: '*', a: u.a.slice(1) });
    return [u.a[0], rest];
  }
  return [ONE, u];
}
function degree(u) {
  const r = splitCoef(u)[1];
  if (!r) return -1e9;
  const fs = r.t === '*' ? r.a : [r];
  let d = 0;
  for (const f of fs) {
    const b = baseOf(f), e = expOf(f);
    if (b.t === 's' && (b.name === 'x' || b.name === 'y') && e.t === 'n') d += val(e);
  }
  return d;
}
function xdeg(u) {
  const r = splitCoef(u)[1];
  if (!r) return 0;
  for (const f of (r.t === '*' ? r.a : [r])) { const b = baseOf(f), e = expOf(f); if (b.t === 's' && b.name === 'x' && e.t === 'n') return val(e); }
  return 0;
}
function cmpTerm(p, q) {
  const rp = splitCoef(p)[1], rq = splitCoef(q)[1];
  if (!rp) return 1; if (!rq) return -1;
  return (degree(q) - degree(p)) || (xdeg(q) - xdeg(p)) || cmpStr(key(rp), key(rq));
}

/* ------------------------------------------------------------ simplifier */
function S(u) {
  if (u._c) return u;
  switch (u.t) {
    case 'n': case 's': return mk(u);
    case '+': return sAdd(u.a.map(S));
    case '*': return sMul(u.a.map(S));
    case '^': return sPow(S(u.b), S(u.e));
    case 'f': return sFn(u.name, S(u.a));
    default: return u;
  }
}
function sAdd(list) {
  let c = ZERO;
  const groups = new Map();
  const stack = list.slice();
  while (stack.length) {
    const t = stack.pop();
    if (t.t === 'n') { c = qadd(c, t); continue; }
    if (t.t === '+') { for (const g of t.a) stack.push(g); continue; }
    if (t.t === '*' && t.a.length === 2 && t.a[0].t === 'n' && t.a[1].t === '+') {
      for (const g of t.a[1].a) stack.push(sMul([t.a[0], g]));
      continue;
    }
    const [k0, rest] = splitCoef(t);
    const k = key(rest);
    let g = groups.get(k);
    if (!g) { g = { rest, coef: ZERO }; groups.set(k, g); }
    g.coef = qadd(g.coef, k0);
  }
  const out = [];
  for (const g of groups.values()) {
    if (isZero(g.coef) || (!isExact(g.coef) && Math.abs(val(g.coef)) < 1e-14)) continue;
    out.push(isOne(g.coef) ? g.rest : withCoef(g.coef, g.rest));
  }
  out.sort(cmpTerm);
  if (!isZero(c)) out.push(c);
  if (!out.length) return ZERO;
  if (out.length === 1) return out[0];
  return mk({ t: '+', a: out });
}
function withCoef(c, rest) {
  if (rest.t === '*') return mk({ t: '*', a: [c].concat(rest.a) });
  return mk({ t: '*', a: [c, rest] });
}
function sMul(list) {
  let c = ONE;
  const groups = new Map();
  const stack = list.slice();
  while (stack.length) {
    const f = stack.pop();
    if (f.t === 'n') { c = qmul(c, f); continue; }
    if (f.t === '*') { for (const g of f.a) stack.push(g); continue; }
    const base = baseOf(f), ex = expOf(f);
    const k = key(base);
    let g = groups.get(k);
    if (!g) { g = { base, exps: [] }; groups.set(k, g); }
    g.exps.push(ex);
  }
  if (isZero(c)) return ZERO;
  const out = [];
  let again = false;
  for (const g of groups.values()) {
    const e = g.exps.length === 1 ? g.exps[0] : sAdd(g.exps);
    const p = sPow(g.base, e);
    if (p.t === 'n') { c = qmul(c, p); continue; }
    if (p.t === '*') again = true;
    out.push(p);
  }
  if (again) return sMul([c].concat(out));
  if (isZero(c)) return ZERO;
  if (!out.length) return c;
  out.sort(cmpFactor);
  if (isOne(c) && out.length === 1) return out[0];
  return mk({ t: '*', a: isOne(c) ? out : [c].concat(out) });
}
function isIntNum(e) { return e.t === 'n' && isExact(e) && e.d === 1; }
function sPow(b, e) {
  if (isZero(e)) return ONE;
  if (isOne(e)) return b;
  if (b.t === 'n') {
    if (isOne(b)) return ONE;
    if (isZero(b) && e.t === 'n' && val(e) > 0) return ZERO;
    if (e.t === 'n') {
      if (!isExact(b) || !isExact(e)) { const r = Math.pow(val(b), val(e)); if (isFinite(r)) return N(r); }
      else if (e.d === 1) { const r = qpow(b, e.n); if (r) return r; }
      else if (val(b) > 0) {
        const r = Math.round(Math.pow(b.n, 1 / e.d)), s = Math.round(Math.pow(b.d, 1 / e.d));
        if (Math.pow(r, e.d) === b.n && Math.pow(s, e.d) === b.d) return sPow(N(r, s), N(e.n));
      }
    }
  }
  if (b.t === '^') {
    if (isIntNum(e)) return sPow(b.b, sMul([b.e, e]));
    if (b.b.t === 's' && b.b.name === 'e') return sPow(b.b, sMul([b.e, e]));
  }
  if (b.t === '*' && isIntNum(e)) return sMul(b.a.map(f => sPow(f, e)));
  if (b.t === 'f' && b.name === 'abs' && isIntNum(e) && e.n % 2 === 0) return sPow(b.a, e);
  if (b.t === 's' && b.name === 'e' && e.t === 'f' && e.name === 'ln') return e.a;
  return mk({ t: '^', b, e });
}
function sFn(name, a) {
  if (a.t === 'n' && isExact(a)) {
    const v = val(a);
    if (v === 0) {
      if (['sin', 'tan', 'asin', 'atan', 'sinh', 'tanh', 'abs'].indexOf(name) >= 0) return ZERO;
      if (name === 'cos' || name === 'cosh' || name === 'sec') return ONE;
    }
    if (name === 'ln' && v === 1) return ZERO;
    if (name === 'abs') return N(Math.abs(a.n), a.d);
  }
  if (name === 'ln' && a.t === 's' && a.name === 'e') return ONE;
  if (name === 'ln' && a.t === '^' && a.b.t === 's' && a.b.name === 'e') return a.e;
  return mk({ t: 'f', name, a });
}

/* ------------------------------------------- expansion / factoring / tidy */
function expand(u) {
  u = S(u);
  switch (u.t) {
    case '+': return sAdd(u.a.map(expand));
    case '*': {
      let acc = [[]];
      for (const f of u.a) {
        const fe = expand(f);
        const ts = fe.t === '+' ? fe.a : [fe];
        if (acc.length * ts.length > 160) return u;
        const nx = [];
        for (const L of acc) for (const t of ts) nx.push(L.concat([t]));
        acc = nx;
      }
      return sAdd(acc.map(L => sMul(L)));
    }
    case '^': {
      const b = expand(u.b);
      if (b.t === '+' && isIntNum(u.e) && u.e.n >= 2 && u.e.n <= 5) {
        let r = b;
        for (let i = 1; i < u.e.n; i++) {
          r = mulExpanded(r, b);
          if (!r) return u;
        }
        return r;
      }
      return sPow(b, u.e);
    }
    default: return u;
  }
}
function mulExpanded(A, B) {
  const as = A.t === '+' ? A.a : [A], bs = B.t === '+' ? B.a : [B];
  if (as.length * bs.length > 160) return null;
  const out = [];
  for (const a of as) for (const b of bs) out.push(sMul([a, b]));
  return sAdd(out);
}
function termFactors(t) {
  const [c, r] = splitCoef(t);
  const m = new Map();
  if (r) for (const f of (r.t === '*' ? r.a : [r])) m.set(key(baseOf(f)), { base: baseOf(f), e: expOf(f) });
  return { c, m };
}
/* Pull out the numeric content and common factors of a sum. With
   together=true, missing bases count as exponent 0, so negative powers
   (denominators) are cleared over a common denominator. */
function factorContent(u, together) {
  if (u.t !== '+') return u;
  const terms = u.a.map(termFactors);
  let g = ONE;
  if (terms.every(t => isExact(t.c))) {
    let gn = 0, ld = 1;
    for (const t of terms) { gn = gcd(gn, t.c.n); ld = lcm(ld, t.c.d); }
    g = N(gn, ld);
    if (terms.every(t => t.c.n < 0)) g = qneg(g);
  }
  const common = [];
  const seen = new Set();
  for (const t of terms) for (const [k, info] of t.m) {
    if (seen.has(k)) continue;
    seen.add(k);
    let ex = null, ok = true, allPresent = true;
    for (const o of terms) {
      const f = o.m.get(k);
      let e2;
      if (!f) { allPresent = false; e2 = ZERO; } else e2 = f.e;
      if (ex === null) { ex = e2; continue; }
      const diff = sAdd([e2, sMul([MONE, ex])]);
      if (diff.t !== 'n') { ok = false; break; }
      if (val(diff) < 0) ex = e2;
    }
    if (!ok || ex === null || isZero(ex)) continue;
    if (!allPresent) {
      if (!together) continue;
      if (!(ex.t === 'n' && val(ex) < 0)) continue;
    }
    common.push(sPow(info.base, ex));
  }
  if (isOne(g) && !common.length) return u;
  const C = sMul([g].concat(common));
  const Cinv = sPow(C, MONE);
  let rem = sAdd(u.a.map(t => sMul([t, Cinv])));
  rem = expand(rem);
  if (rem.t === '+') rem = factorContent(rem, false);
  return sMul([C, rem]);
}
function hasNegExpTerm(s) {
  return s.a.some(t => { const r = splitCoef(t)[1]; if (!r) return false; return (r.t === '*' ? r.a : [r]).some(f => f.t === '^' && f.e.t === 'n' && val(f.e) < 0); });
}
const niceCache = new Map();
function pickBest(u) {
  const cands = [[u, 0]];
  if (size(u) < 260) {
    const E = expand(u);
    cands.push([E, 0]);
    for (const x of [u, E]) if (x.t === '+') { cands.push([factorContent(x, false), 1]); cands.push([factorContent(x, true), 1]); }
  }
  let best = u, bs = size(u);
  for (const [c, bias] of cands) { const s = size(c); if (s + bias < bs) { best = c; bs = s; } }
  return best;
}
function isPoly(u) {
  switch (u.t) {
    case 'n': return true;
    case 's': return u.name !== 'e';
    case '^': return u.b.t === 's' && u.b.name !== 'e' && isIntNum(u.e) && u.e.n > 0;
    case '*': case '+': return u.a.every(isPoly);
    default: return false;
  }
}
function nice(u) {
  const r = niceRec(u);
  const E = expand(r);
  if (E.t === '+' && isPoly(E) && size(E) <= size(r) + 3) return E;
  return r;
}
function niceRec(u) {
  u = S(u);
  const k = key(u);
  if (niceCache.has(k)) return niceCache.get(k);
  let v;
  switch (u.t) {
    case '+': v = sAdd(u.a.map(niceRec)); break;
    case '*': v = sMul(u.a.map(niceRec)); break;
    case '^': {
      let b = niceRec(u.b);
      if (b.t === '+' && hasNegExpTerm(b)) b = factorContent(b, true);
      v = sPow(b, niceRec(u.e));
      break;
    }
    case 'f': v = sFn(u.name, niceRec(u.a)); break;
    default: v = u;
  }
  const r = pickBest(v);
  if (niceCache.size > 4000) niceCache.clear();
  niceCache.set(k, r);
  return r;
}

/* ---------------------------------------------------------------- parser */
const FUNCS = ['arcsin', 'arccos', 'arctan', 'cosec', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sqrt',
  'sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'exp', 'log', 'abs', 'ln'];
const FUNC_ALIAS = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', cosec: 'csc', log: 'ln' };
class ParseError extends Error { constructor(msg, pos) { super(msg); this.pos = pos; } }
function normalize(s) {
  return String(s)
    .replace(/[−–—]/g, '-').replace(/[×·∙⋅]/g, '*').replace(/÷/g, '/')
    .replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/⁻¹/g, '^-1')
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^')
    .replace(/[{[]/g, '(').replace(/[}\]]/g, ')');
}
function tokenize(s) {
  const toks = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (/[0-9.]/.test(ch)) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) throw new ParseError('A lone “.” is not a number', i);
      toks.push({ k: 'num', v: m[1], pos: i }); i += m[1].length; continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < s.length && /[A-Za-z]/.test(s[j])) j++;
      const run = s.slice(i, j).toLowerCase();
      let p = 0;
      while (p < run.length) {
        let hit = null;
        for (const f of FUNCS) if (run.startsWith(f, p)) { hit = f; break; }
        if (hit) { toks.push({ k: 'fn', v: FUNC_ALIAS[hit] || hit, pos: i + p }); p += hit.length; continue; }
        if (run.startsWith('pi', p)) { toks.push({ k: 'id', v: 'pi', pos: i + p }); p += 2; continue; }
        toks.push({ k: 'id', v: run[p], pos: i + p }); p++;
      }
      i = j; continue;
    }
    if ('+-*/^()'.indexOf(ch) >= 0) { toks.push({ k: 'op', v: ch, pos: i }); i++; continue; }
    throw new ParseError('“' + ch + '” is not something this page understands', i);
  }
  return toks;
}
class Parser {
  constructor(toks, len) { this.t = toks; this.i = 0; this.len = len; }
  peek() { return this.t[this.i]; }
  next() { return this.t[this.i++]; }
  isOp(v) { const t = this.peek(); return !!t && t.k === 'op' && t.v === v; }
  where() { const t = this.peek(); return t ? t.pos : this.len; }
  parse() {
    if (!this.t.length) throw new ParseError('Type a function of x and y', 0);
    const e = this.expr();
    if (this.i < this.t.length) throw new ParseError('Unexpected “' + this.peek().v + '”', this.peek().pos);
    return e;
  }
  expr() {
    let a = this.term();
    while (this.isOp('+') || this.isOp('-')) {
      const op = this.next().v, b = this.term();
      a = op === '+' ? add(a, b) : add(a, mul(MONE, b));
    }
    return a;
  }
  term() {
    let a = this.unary();
    while (this.isOp('*') || this.isOp('/')) {
      const op = this.next().v, b = this.unary();
      a = op === '*' ? mul(a, b) : mul(a, pow(b, MONE));
    }
    return a;
  }
  unary() {
    if (this.isOp('-')) { this.next(); return mul(MONE, this.unary()); }
    if (this.isOp('+')) { this.next(); return this.unary(); }
    return this.implicit();
  }
  startsPrimary() { const t = this.peek(); return !!t && (t.k === 'num' || t.k === 'id' || t.k === 'fn' || (t.k === 'op' && t.v === '(')); }
  implicit() {
    let a = this.power();
    while (this.startsPrimary()) a = mul(a, this.power());
    return a;
  }
  power() {
    const b = this.primary();
    if (this.isOp('^')) { this.next(); return pow(b, this.expUnary()); }
    return b;
  }
  expUnary() {
    if (this.isOp('-')) { this.next(); return mul(MONE, this.expUnary()); }
    if (this.isOp('+')) { this.next(); return this.expUnary(); }
    return this.power();
  }
  primary() {
    const t = this.next();
    if (!t) throw new ParseError('The expression stops too early', this.len);
    if (t.k === 'num') return numFromString(t.v);
    if (t.k === 'id') return sym(t.v);
    if (t.k === 'op' && t.v === '(') {
      if (this.isOp(')')) throw new ParseError('Empty brackets', t.pos);
      const e = this.expr();
      if (!this.isOp(')')) throw new ParseError('Missing “)”', this.where());
      this.next();
      return e;
    }
    if (t.k === 'fn') return this.func(t);
    throw new ParseError('Unexpected “' + t.v + '”', t.pos);
  }
  func(t) {
    let name = t.v, p = null;
    if (this.isOp('^')) {
      this.next();
      const e = this.expUnary();
      const ev = S(e);
      if (ev.t === 'n' && val(ev) === -1) {
        if (['sin', 'cos', 'tan'].indexOf(name) >= 0) name = 'a' + name;
        else throw new ParseError('Only sin⁻¹, cos⁻¹ and tan⁻¹ are supported', t.pos);
      } else p = e;
    }
    let arg;
    if (this.isOp('(')) {
      this.next();
      if (this.isOp(')')) throw new ParseError(name + '( ) needs something inside', t.pos);
      arg = this.expr();
      if (!this.isOp(')')) throw new ParseError('Missing “)”', this.where());
      this.next();
    } else {
      if (!this.startsPrimary() || this.peek().k === 'fn') throw new ParseError(t.v + ' needs an argument', t.pos);
      arg = this.power();
      while (this.startsPrimary() && this.peek().k !== 'fn') arg = mul(arg, this.power());
    }
    let node;
    if (name === 'sqrt') node = pow(arg, HALF);
    else if (name === 'exp') node = pow(E_SYM, arg);
    else node = fn(name, arg);
    if (p) node = pow(node, p);
    return node;
  }
}
function parse(str) {
  const s = normalize(str);
  const p = new Parser(tokenize(s), s.length);
  return S(p.parse());
}

/* ------------------------------------------------------- differentiation */
const RULE = {
  sin: ['\\cos u', u => fn('cos', u)],
  cos: ['-\\sin u', u => mul(MONE, fn('sin', u))],
  tan: ['\\sec^{2} u', u => pow(fn('sec', u), TWO)],
  sec: ['\\sec u\\tan u', u => mul(fn('sec', u), fn('tan', u))],
  csc: ['-\\operatorname{cosec} u\\cot u', u => mul(MONE, fn('csc', u), fn('cot', u))],
  cot: ['-\\operatorname{cosec}^{2} u', u => mul(MONE, pow(fn('csc', u), TWO))],
  ln: ['\\frac{1}{u}', u => pow(u, MONE)],
  asin: ['\\frac{1}{\\sqrt{1-u^{2}}}', u => pow(add(ONE, mul(MONE, pow(u, TWO))), N(-1, 2))],
  acos: ['-\\frac{1}{\\sqrt{1-u^{2}}}', u => mul(MONE, pow(add(ONE, mul(MONE, pow(u, TWO))), N(-1, 2)))],
  atan: ['\\frac{1}{1+u^{2}}', u => pow(add(ONE, pow(u, TWO)), MONE)],
  sinh: ['\\cosh u', u => fn('cosh', u)],
  cosh: ['\\sinh u', u => fn('sinh', u)],
  tanh: ['\\frac{1}{\\cosh^{2} u}', u => pow(fn('cosh', u), N(-2))],
  abs: ['\\frac{u}{|u|}', u => mul(u, pow(fn('abs', u), MONE))]
};
const FN_NAME = {
  sin: '\\sin', cos: '\\cos', tan: '\\tan', sec: '\\sec', csc: '\\operatorname{cosec}', cot: '\\cot',
  ln: '\\log', asin: '\\sin^{-1}', acos: '\\cos^{-1}', atan: '\\tan^{-1}', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh'
};
function rawMul() {
  const fs = Array.prototype.slice.call(arguments).filter(f => !isOne(f));
  if (!fs.length) return ONE;
  if (fs.length === 1) return fs[0];
  return { t: '*', a: fs, raw: true };
}
const rawAdd = a => ({ t: '+', a, raw: true });
const frac = (n, d) => ({ t: 'frac', n, d });
const neg = u => rawMul(MONE, u);

function d(u, v) {
  u = S(u);
  if (!dep(u, v)) return { res: ZERO, step: { kind: 'const', u, v, res: ZERO, trivial: true, title: 'Contains no ' + v + ', so it is a constant here', lines: [ZERO], sub: [] } };
  if (u.t === 's') return { res: ONE, step: { kind: 'var', u, v, res: ONE, trivial: true, title: 'Derivative of ' + v + ' with respect to itself', lines: [ONE], sub: [] } };
  switch (u.t) {
    case '+': return dSum(u, v);
    case '*': return dProd(u, v);
    case '^': return dPow(u, v);
    case 'f': return dFn(u, v);
  }
  throw new Error('cannot differentiate');
}
function step(o) { o.sub = o.sub || []; o.trivial = !!o.trivial; return o; }
function dSum(u, v) {
  const parts = u.a.map(t => d(t, v));
  const res = nice(sAdd(parts.map(p => p.res)));
  return { res, step: step({ kind: 'sum', u, v, res, title: 'Sum rule: differentiate term by term', ruleTex: '\\frac{\\partial}{\\partial ' + v + '}(u\\pm w)=\\frac{\\partial u}{\\partial ' + v + '}\\pm\\frac{\\partial w}{\\partial ' + v + '}',
    lines: [rawAdd(u.a.map(t => Dop(v, t))), rawAdd(parts.map(p => p.res)), res], sub: parts.map(p => p.step) }) };
}
function dProd(u, v) {
  const consts = [], deps = [];
  for (const f of u.a) (dep(f, v) ? deps : consts).push(f);
  const C = consts.length ? sMul(consts) : ONE;
  if (deps.length === 1) {
    const inner = d(deps[0], v);
    const res = nice(sMul([C, inner.res]));
    const lines = [rawMul(C, Dop(v, deps[0]))];
    if (inner.step.kind !== 'var') lines.push(rawMul(C, inner.res));
    lines.push(res);
    return { res, step: step({ kind: 'cmul', u, v, res, title: 'Constant multiple: the factor without ' + v + ' stays outside', ruleTex: '\\frac{\\partial}{\\partial ' + v + '}(c\\,u)=c\\,\\frac{\\partial u}{\\partial ' + v + '}', lines, sub: inner.step.kind === 'var' ? [] : [inner.step] }) };
  }
  const num = [], den = [];
  for (const f of deps) {
    if (f.t === '^' && f.e.t === 'n' && val(f.e) < 0) den.push(sPow(f.b, qneg(f.e))); else num.push(f);
  }
  if (num.length && den.length) {
    const A = sMul(num), B = sMul(den);
    const dA = d(A, v), dB = d(B, v);
    const numer = sAdd([sMul([dA.res, B]), sMul([MONE, A, dB.res])]);
    const res = nice(sMul([C, numer, sPow(B, N(-2))]));
    const B2 = { t: '^', b: B, e: TWO, raw: true };
    const l1 = rawMul(C, frac(rawAdd([rawMul(B, Dop(v, A)), neg(rawMul(A, Dop(v, B)))]), B2));
    const l2 = rawMul(C, frac(rawAdd([rawMul(B, dA.res), neg(rawMul(A, dB.res))]), B2));
    return { res, step: step({ kind: 'quot', u, v, res, title: 'Quotient rule: both top and bottom contain ' + v,
      ruleTex: '\\frac{\\partial}{\\partial ' + v + '}\\left(\\frac{u}{w}\\right)=\\frac{w\\,u_' + v + '-u\\,w_' + v + '}{w^{2}}',
      lines: [l1, l2, res], sub: [dA.step, dB.step] }) };
  }
  const U = deps[0], V = deps.length === 2 ? deps[1] : sMul(deps.slice(1));
  const dU = d(U, v), dV = d(V, v);
  const res = nice(sMul([C, sAdd([sMul([dU.res, V]), sMul([U, dV.res])])]));
  const l1 = rawMul(C, rawAdd([rawMul(Dop(v, U), V), rawMul(U, Dop(v, V))]));
  const l2 = rawMul(C, rawAdd([rawMul(dU.res, V), rawMul(U, dV.res)]));
  return { res, step: step({ kind: 'prod', u, v, res, title: 'Product rule: two factors contain ' + v,
    ruleTex: '\\frac{\\partial}{\\partial ' + v + '}(u\\,w)=u_' + v + '\\,w+u\\,w_' + v,
    lines: [l1, l2, res], sub: [dU.step, dV.step] }) };
}
function dPow(u, v) {
  const b = u.b, e = u.e, db = dep(b, v), de = dep(e, v);
  if (db && !de) {
    const inner = d(b, v);
    const em1 = sAdd([e, MONE]);
    const res = nice(sMul([e, sPow(b, em1), inner.res]));
    if (b.t === 's') {
      return { res, step: step({ kind: 'power', u, v, res, trivial: true, title: 'Power rule', ruleTex: '\\frac{d}{d' + v + '}' + v + '^{n}=n\\,' + v + '^{n-1}', lines: [res], sub: [] }) };
    }
    const pe = { t: '^', b, e: em1, raw: true };
    const isRoot = e.t === 'n' && e.n === 1 && e.d === 2;
    return { res, step: step({ kind: 'powchain', u, v, res, title: (isRoot ? 'Square root as a power ½' : 'Power rule') + ' with the chain rule',
      ruleTex: '\\frac{\\partial}{\\partial ' + v + '}u^{n}=n\\,u^{n-1}\\,\\frac{\\partial u}{\\partial ' + v + '}',
      lines: [rawMul(e, pe, Dop(v, b)), rawMul(e, pe, inner.res), res], sub: [inner.step] }) };
  }
  if (!db && de) {
    const inner = d(e, v);
    const isE = b.t === 's' && b.name === 'e';
    const outer = isE ? u : sMul([u, sFn('ln', b)]);
    const res = nice(sMul([outer, inner.res]));
    const title = isE ? 'Exponential rule' + (e.t === 's' ? '' : ' with the chain rule') : 'Exponential with constant base' + (e.t === 's' ? '' : ', chain rule');
    const ruleTex = isE ? '\\frac{\\partial}{\\partial ' + v + '}e^{u}=e^{u}\\,\\frac{\\partial u}{\\partial ' + v + '}' : '\\frac{\\partial}{\\partial ' + v + '}a^{u}=a^{u}\\log a\\,\\frac{\\partial u}{\\partial ' + v + '}';
    const o = isE ? u : rawMul(u, fn('ln', b));
    if (e.t === 's') return { res, step: step({ kind: 'exp', u, v, res, trivial: true, title, ruleTex, lines: [res], sub: [] }) };
    return { res, step: step({ kind: 'exp', u, v, res, title, ruleTex, lines: [rawMul(o, Dop(v, e)), rawMul(o, inner.res), res], sub: [inner.step] }) };
  }
  const dE = d(e, v), dB = d(b, v);
  const res = nice(sMul([u, sAdd([sMul([dE.res, sFn('ln', b)]), sMul([e, dB.res, sPow(b, MONE)])])]));
  const l1 = rawMul(u, rawAdd([rawMul(Dop(v, e), fn('ln', b)), rawMul(e, frac(Dop(v, b), b))]));
  const l2 = rawMul(u, rawAdd([rawMul(dE.res, fn('ln', b)), rawMul(e, frac(dB.res, b))]));
  return { res, step: step({ kind: 'logdiff', u, v, res, title: 'Variable base and variable exponent: logarithmic differentiation',
    ruleTex: '\\log F = w\\log u\\;\\Rightarrow\\;\\frac{\\partial F}{\\partial ' + v + '}=F\\left(w_' + v + '\\log u+\\frac{w\\,u_' + v + '}{u}\\right)',
    lines: [l1, l2, res], sub: [dE.step, dB.step] }) };
}
function dFn(u, v) {
  const a = u.a, r = RULE[u.name];
  const outer = S(r[1](a));
  const inner = d(a, v);
  const res = nice(sMul([outer, inner.res]));
  const ruleTex = '\\frac{d}{du}' + (u.name === 'abs' ? '|u|' : FN_NAME[u.name] + ' u') + '=' + r[0];
  if (a.t === 's') return { res, step: step({ kind: 'fn', u, v, res, trivial: true, title: 'Standard derivative', ruleTex, lines: [res], sub: [] }) };
  return { res, step: step({ kind: 'chain', u, v, res, title: 'Chain rule: outer function, then the inside',
    ruleTex: ruleTex + ',\\quad \\frac{\\partial}{\\partial ' + v + '}f(u)=f\'(u)\\,\\frac{\\partial u}{\\partial ' + v + '}',
    lines: [rawMul(outer, Dop(v, a)), rawMul(outer, inner.res), res], sub: [inner.step] }) };
}

/* ------------------------------------------------------------ LaTeX out */
function fmtNum(x, sig) {
  if (!isFinite(x)) return isNaN(x) ? 'undefined' : (x > 0 ? '∞' : '−∞');
  if (x === 0) return '0';
  sig = sig || 6;
  const ax = Math.abs(x);
  if (ax >= 1e6 || ax < 1e-4) {
    const s = x.toExponential(sig - 2).replace(/\.?0+e/, 'e');
    return s.replace('e+', 'e').replace('-', '−');
  }
  let s = Number(x.toPrecision(sig)).toString();
  return s.replace('-', '−');
}
function numTex(q) {
  if (!isExact(q)) return fmtNum(val(q)).replace('−', '-');
  if (q.d === 1) return String(q.n);
  return (q.n < 0 ? '-' : '') + '\\frac{' + Math.abs(q.n) + '}{' + q.d + '}';
}
function symTex(n) { return n === 'pi' ? '\\pi ' : n; }
function isNegTerm(u) {
  if (u.t === 'n') return val(u) < 0;
  if (u.t === '*') return u.a[0].t === 'n' && val(u.a[0]) < 0;
  if (u.t === 'frac') return isNegTerm(u.n);
  return false;
}
function negTerm(u) {
  if (u.t === 'n') return qneg(u);
  if (u.t === 'frac') return { t: 'frac', n: negTerm(u.n), d: u.d };
  const c = qneg(u.a[0]);
  const rest = u.a.slice(1);
  const a = isOne(c) ? rest : [c].concat(rest);
  if (a.length === 1) return a[0];
  return u.raw ? { t: '*', a, raw: true } : { t: '*', a };
}
function negAny(t) {
  if (isNegTerm(t)) return negTerm(t);
  if (t.t === 'n') return qneg(t);
  if (t.t === '*' && t.a[0].t === 'n') return { t: '*', a: [qneg(t.a[0])].concat(t.a.slice(1)) };
  return { t: '*', a: [MONE].concat(t.t === '*' ? t.a : [t]) };
}
function paren(s) { return '\\left(' + s + '\\right)'; }
function T(u) {
  switch (u.t) {
    case 'n': return numTex(u);
    case 's': return symTex(u.name);
    case 'D': return u.a.t === 's' ? '\\frac{\\partial ' + u.a.name + '}{\\partial ' + u.v + '}' : '\\frac{\\partial}{\\partial ' + u.v + '}' + paren(T(u.a));
    case 'f': return fnTex(u, null);
    case '^': return powTex(u);
    case '*': return u.raw ? rawMulTex(u) : mulTex(u);
    case '+': return addTex(u);
    case 'frac': return '\\frac{' + T(u.n) + '}{' + T(u.d) + '}';
  }
  return '?';
}
function addTex(u) {
  let terms = u.a.slice();
  if (!u.raw && isNegTerm(terms[0])) {
    const i = terms.findIndex(t => !isNegTerm(t));
    if (i > 0) { const p = terms.splice(i, 1)[0]; terms.unshift(p); }
  }
  let s = '';
  terms.forEach((t, i) => {
    const neg = i > 0 && isNegTerm(t);
    const shown = neg ? negTerm(t) : t;
    const tt = shown.t === '+' ? paren(T(shown)) : T(shown);
    s += i === 0 ? tt : (neg ? ' - ' : ' + ') + tt;
  });
  return s;
}
function fnTex(f, p) {
  const a = f.a;
  if (f.name === 'abs') { const s = '\\left|' + T(a) + '\\right|'; return p ? s + '^{' + p + '}' : s; }
  const simple = a.t === 's' || (a.t === 'n' && isExact(a) && a.d === 1 && a.n > 0);
  const argS = simple ? ' ' + T(a) : paren(T(a));
  const nm = FN_NAME[f.name];
  if (!p) return nm + argS;
  if (f.name === 'ln' || f.name[0] === 'a') return paren(nm + argS) + '^{' + p + '}';
  return nm + '^{' + p + '}' + argS;
}
function expTex(e) {
  if (e.t === 'n' && isExact(e) && e.d !== 1) return e.n + '/' + e.d;
  return T(e);
}
function needsParenBase(b) {
  if (b.t === 's') return false;
  if (b.t === 'n') return !(isExact(b) && b.d === 1 && b.n >= 0);
  if (b.t === 'f') return true;
  return true;
}
function powTex(u) {
  const b = u.b, e = u.e;
  if (e.t === 'n' && isExact(e)) {
    if (e.n === 1 && e.d === 2) return '\\sqrt{' + T(b) + '}';
    if (e.n < 0 && !u.raw) {
      const pe = qneg(e);
      return '\\frac{1}{' + (isOne(pe) ? T(b) : powTex({ t: '^', b, e: pe })) + '}';
    }
    if (b.t === 'f' && e.d === 1 && e.n > 0) return fnTex(b, e.n);
  }
  if (b.t === 's' && b.name === 'e') return 'e^{' + T(e) + '}';
  if (b.t === 'f' && b.name === 'abs') return T(b) + '^{' + expTex(e) + '}';
  const bs = needsParenBase(b) ? paren(T(b)) : T(b);
  return bs + '^{' + expTex(e) + '}';
}
function joinFactors(list, coefStr, signed) {
  let s = coefStr || '';
  const multi = list.length + (coefStr ? 1 : 0) + (signed ? 1 : 0) > 1;
  let prevFnBare = false;
  list.forEach((f, i) => {
    let ft = (f.t === '+') ? (multi ? paren(T(f)) : T(f)) : T(f);
    if (s && /^[0-9.]/.test(ft)) s += '\\cdot ';
    else if (prevFnBare) s += '\\,';
    s += ft;
    const bareArg = g => g.t === 's' || g.t === 'n';
    prevFnBare = (f.t === 'f' && bareArg(f.a) && f.name !== 'abs') || (f.t === '^' && f.b.t === 'f' && bareArg(f.b.a) && f.b.name !== 'abs');
  });
  return s;
}
function mulTex(u) {
  let fs = u.a, sign = '', c = null;
  if (fs[0].t === 'n') { c = fs[0]; fs = fs.slice(1); if (val(c) < 0) { sign = '-'; c = qneg(c); } }
  const sums = fs.filter(f => f.t === '+');
  if (sums.length === 1) {
    const sm = sums[0];
    const nNeg = sm.a.filter(isNegTerm).length, nPos = sm.a.length - nNeg;
    if ((sign && nNeg >= nPos) || (!sign && nNeg > nPos)) {
      const flipped = { t: '+', a: sm.a.map(negAny) };
      fs = fs.map(f => f === sm ? flipped : f);
      sign = sign ? '' : '-';
    }
  }
  const numF = [], denF = [];
  for (const f of fs) {
    if (f.t === '^' && f.e.t === 'n' && val(f.e) < 0) {
      const pe = qneg(f.e);
      denF.push(isOne(pe) ? f.b : { t: '^', b: f.b, e: pe });
    } else numF.push(f);
  }
  let cNum = '', cDen = '';
  if (c) {
    if (isExact(c)) { if (c.n !== 1) cNum = String(c.n); if (c.d !== 1) cDen = String(c.d); }
    else cNum = numTex(c);
  }
  if (!denF.length && !cDen) {
    if (!numF.length) return sign + (cNum || '1');
    return sign + joinFactors(numF, cNum, !!sign);
  }
  const top = numF.length ? joinFactors(numF, cNum) : (cNum || '1');
  const bot = joinFactors(denF, cDen);
  return sign + '\\frac{' + top + '}{' + bot + '}';
}
function rawMulTex(u) {
  let fs = u.a, s = '';
  if (fs[0].t === 'n' && val(fs[0]) === -1 && fs.length > 1) { s = '-'; fs = fs.slice(1); }
  return s + fs.map((f, i) => {
    const t = T(f);
    if (f.t === '+') return paren(t);
    if (i > 0 && isNegTerm(f)) return paren(t);
    return t;
  }).join(' \\cdot ');
}
function tex(u) { return T(u); }

/* --------------------------------------------------------- plain printer */
function P(u, ctx) {
  switch (u.t) {
    case 'n': return isExact(u) ? (u.d === 1 ? String(u.n) : u.n + '/' + u.d) : fmtNum(val(u));
    case 's': return u.name === 'pi' ? 'π' : u.name;
    case 'f': {
      const nm = { ln: 'log', asin: 'sin⁻¹', acos: 'cos⁻¹', atan: 'tan⁻¹', csc: 'cosec' }[u.name] || u.name;
      return u.name === 'abs' ? '|' + P(u.a) + '|' : nm + '(' + P(u.a) + ')';
    }
    case '^': {
      if (u.e.t === 'n' && u.e.n === 1 && u.e.d === 2) return '√(' + P(u.b) + ')';
      const b = (u.b.t === 's' || (u.b.t === 'n' && u.b.n >= 0 && u.b.d === 1)) ? P(u.b) : '(' + P(u.b) + ')';
      const e = (u.e.t === 's' || (u.e.t === 'n' && u.e.d === 1 && u.e.n >= 0)) ? P(u.e) : '(' + P(u.e) + ')';
      return b + '^' + e;
    }
    case '*': return u.a.map(f => f.t === '+' ? '(' + P(f) + ')' : P(f)).join('·').replace(/^-1·/, '−');
    case '+': return u.a.map((t, i) => { const s = P(t); return i === 0 ? s : (s[0] === '-' || s[0] === '−' ? ' − ' + s.slice(1) : ' + ' + s); }).join('');
    case 'D': return '∂(' + P(u.a) + ')/∂' + u.v;
    case 'frac': return '(' + P(u.n) + ')/(' + P(u.d) + ')';
  }
  return '?';
}

/* -------------------------------------------------------------- numerics */
const FNS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, sec: x => 1 / Math.cos(x), csc: x => 1 / Math.sin(x),
  cot: x => Math.cos(x) / Math.sin(x), ln: Math.log, asin: Math.asin, acos: Math.acos, atan: Math.atan,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, abs: Math.abs
};
function compile(u) {
  switch (u.t) {
    case 'n': { const v = val(u); return () => v; }
    case 's': {
      if (u.name === 'e') return () => Math.E;
      if (u.name === 'pi') return () => Math.PI;
      const nm = u.name; return env => env[nm];
    }
    case '+': { const fs = u.a.map(compile); return env => { let s = 0; for (let i = 0; i < fs.length; i++) s += fs[i](env); return s; }; }
    case '*': { const fs = u.a.map(compile); return env => { let p = 1; for (let i = 0; i < fs.length; i++) p *= fs[i](env); return p; }; }
    case '^': {
      const fb = compile(u.b);
      if (u.b.t === 's' && u.b.name === 'e') { const fe = compile(u.e); return env => Math.exp(fe(env)); }
      if (u.e.t === 'n') {
        const e = val(u.e);
        if (e === 2) return env => { const b = fb(env); return b * b; };
        if (e === -1) return env => 1 / fb(env);
        if (e === 0.5) return env => Math.sqrt(fb(env));
        if (isExact(u.e) && u.e.d % 2 === 1 && u.e.d > 1) {
          const oddN = Math.abs(u.e.n) % 2 === 1;
          return env => { const b = fb(env); if (b >= 0) return Math.pow(b, e); const r = Math.pow(-b, e); return oddN ? -r : r; };
        }
        return env => Math.pow(fb(env), e);
      }
      const fe = compile(u.e);
      return env => Math.pow(fb(env), fe(env));
    }
    case 'f': { const fa = compile(u.a), F = FNS[u.name]; return env => F(fa(env)); }
  }
  return () => NaN;
}

/* ------------------------------------------------------------- top level */
function analyse(str) {
  const f = parse(str);
  const fx = d(f, 'x'), fy = d(f, 'y');
  const fxx = d(fx.res, 'x'), fxy = d(fx.res, 'y'), fyx = d(fy.res, 'x'), fyy = d(fy.res, 'y');
  const lap = nice(sAdd([fxx.res, fyy.res]));
  const mixedDiff = nice(sAdd([fxy.res, sMul([MONE, fyx.res])]));
  const params = Array.from(symbols(f)).filter(s => s !== 'x' && s !== 'y').sort();
  return { f, fx, fy, fxx, fxy, fyx, fyy, lap, mixedSame: isZero(mixedDiff) || key(fxy.res) === key(fyx.res), params };
}

const API = { parse, analyse, d, nice, S, expand, tex, plain: P, compile, key, size, fmtNum, ParseError, normalize, sym, N, val };
if (typeof module !== 'undefined' && module.exports) module.exports = API;
else root.PDE = API;
})(typeof window !== 'undefined' ? window : this);
