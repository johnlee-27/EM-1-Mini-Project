// Every printed line of the working must equal the step's result: convert the TeX back to
// input syntax, re-parse it, evaluate at random points. This is what caught a dropped bracket
// in a negated sum during development.  Run: node test/printer.test.js
'use strict';
const E = require('../src/engine.js');
let seed = 77;
const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function group(t, i) { if (t[i] !== '{') throw new Error('expected { at ' + i + ' in ' + t); let d = 0, j = i; for (; j < t.length; j++) { if (t[j] === '{') d++; else if (t[j] === '}') { d--; if (!d) break; } } return [t.slice(i + 1, j), j + 1]; }
function conv(t) {
  let out = '', i = 0;
  while (i < t.length) {
    if (t.startsWith('\\frac', i)) { i += 5; const [A, i2] = group(t, i); const [B, i3] = group(t, i2); out += '((' + conv(A) + ')/(' + conv(B) + '))'; i = i3; continue; }
    if (t.startsWith('\\sqrt', i)) { i += 5; const [A, i2] = group(t, i); out += 'sqrt(' + conv(A) + ')'; i = i2; continue; }
    if (t.startsWith('\\operatorname', i)) { i += 13; const [A, i2] = group(t, i); out += ' ' + A + ' '; i = i2; continue; }
    if (t[i] === '^') { i++; if (t[i] === '{') { const [A, i2] = group(t, i); out += '^(' + conv(A) + ')'; i = i2; } else out += '^'; continue; }
    if (t.startsWith('\\left(', i)) { out += '('; i += 6; continue; }
    if (t.startsWith('\\right)', i)) { out += ')'; i += 7; continue; }
    if (t.startsWith('\\left|', i)) { out += ' abs('; i += 6; continue; }
    if (t.startsWith('\\right|', i)) { out += ')'; i += 7; continue; }
    if (t.startsWith('\\cdot', i)) { out += '*'; i += 5; continue; }
    if (t.startsWith('\\,', i)) { out += '*'; i += 2; continue; }
    if (t[i] === '\\') { let j = i + 1; while (j < t.length && /[a-z]/i.test(t[j])) j++; out += ' ' + t.slice(i + 1, j) + ' '; i = j; continue; }
    out += t[i]; i++;
  }
  return out;
}
const srcs = ['x^3 + y^3 - 3a x y', 'log(x^2 + y^2)', 'tan^-1(y/x)', 'x^y', 'e^(xy)', 'e^x (x cos y - y sin y)', 'sqrt(x^2+y^2)',
  'sin(x y) + cos(x) y^2', 'x^2 y / (x + y)', '(x^2 - y^2)/(x^2 + y^2)', 'sin^-1(x/y)', 'cos^-1(x y)', '2^(x y) + 3^x',
  'tan(x+2y) + sec(x) + cosec(y) + cot(x y)', 'sinh(x) cosh(y) + tanh(x y)', 'x/y + y/x', '(x+y)^5', 'log(x) log(y)',
  'x^(1/3) y^(2/3)', 'e^(-(x^2 + y^2))', 'sin x cos y', '3x^2y - 2xy^3 + 7', 'y^x + x^x', 'log(x + sqrt(x^2 + y^2))',
  '1/sqrt(x^2+y^2)', 'exp(x) sin(y)', '(x+y)/(x-y)', 'x y^2 e^(x/y)', 'sin^2 x + cos^2 y', 'pi x^2 y', 'x^2 - y^2', 'k x^2 sin(y/x)'];
let lines = 0, bad = 0;
const pts = []; for (let i = 0; i < 6; i++) pts.push({ x: 0.35 + rand() * 0.5, y: 0.3 + rand() * 0.5, a: 1.3, k: 0.7 });
function hasD(n) { if (!n || typeof n !== 'object') return false; if (n.t === 'D') return true; return ['a', 'b', 'e', 'n', 'd'].some(k => Array.isArray(n[k]) ? n[k].some(hasD) : (n[k] && typeof n[k] === 'object' && hasD(n[k]))); }
function walk(st, src) {
  const R = E.compile(st.res);
  for (const ln of st.lines) {
    if (hasD(ln)) continue;
    const t = E.tex(ln); lines++;
    let F;
    try { F = E.compile(E.parse(conv(t))); } catch (e) { bad++; console.log('UNPARSEABLE', src, '|', t, '|', conv(t), e.message); continue; }
    for (const p of pts) {
      const a = F(p), b = R(p);
      if (!(isNaN(a) && isNaN(b)) && !(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)))) { bad++; console.log('MISMATCH', src, '\n   line:', t, '\n   result:', E.tex(st.res), a, b); break; }
    }
  }
  st.sub.forEach(s => walk(s, src));
}
for (const s of srcs) { const A = E.analyse(s); for (const k of ['fx', 'fy', 'fxx', 'fxy', 'fyx', 'fyy']) walk(A[k].step, s + ' [' + k + ']');
  // also the final forms and the function itself
  for (const n of [A.f, A.lap]) { const t = E.tex(n); lines++; const F = E.compile(E.parse(conv(t))), R = E.compile(n); for (const p of pts) if (!(isNaN(F(p)) && isNaN(R(p))) && !(Math.abs(F(p) - R(p)) <= 1e-9 * Math.max(1, Math.abs(R(p))))) { bad++; console.log('MISMATCH top', s, t); break; } } }
console.log(lines + ' printed lines of working checked, ' + bad + ' problems');
process.exitCode = bad ? 1 : 0;
