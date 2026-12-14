// Every derivative the engine produces is compared with a finite-difference estimate
// at 25 random points per function.  Run: node test/engine.test.js [--verbose]
'use strict';
const E = require('../src/engine.js');
const VERBOSE = process.argv.includes('--verbose');
// Seeded generator so a failure can be reproduced exactly.
let seed = 20261214;
const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const cases = [
  ['x^3 + y^3 - 3a x y', { a: 1.3 }, [0.2, 2], [0.2, 2]],
  ['log(x^2 + y^2)', {}, [0.3, 2], [0.3, 2]],
  ['tan^-1(y/x)', {}, [0.3, 2], [0.3, 2]],
  ['x^y', {}, [0.3, 2.5], [-1.5, 1.5]],
  ['e^(xy)', {}, [-1, 1], [-1, 1]],
  ['e^x (x cos y - y sin y)', {}, [-1, 1], [-1, 1]],
  ['sqrt(x^2+y^2)', {}, [0.3, 2], [0.3, 2]],
  ['sin(x y) + cos(x) y^2', {}, [-1, 1], [-1, 1]],
  ['x^2 y / (x + y)', {}, [0.3, 2], [0.3, 2]],
  ['(x^2 - y^2)/(x^2 + y^2)', {}, [0.3, 2], [0.3, 2]],
  ['sin^-1(x/y)', {}, [0.1, 0.5], [1, 2]],
  ['cos^-1(x y)', {}, [0.1, 0.6], [0.1, 0.6]],
  ['2^(x y) + 3^x', {}, [-1, 1], [-1, 1]],
  ['tan(x+2y) + sec(x) + cosec(y) + cot(x y)', {}, [0.1, 0.4], [0.1, 0.4]],
  ['sinh(x) cosh(y) + tanh(x y)', {}, [-1, 1], [-1, 1]],
  ['x/y + y/x', {}, [0.5, 2], [0.5, 2]],
  ['(x+y)^5', {}, [-1, 1], [-1, 1]],
  ['log(x) log(y)', {}, [0.5, 2], [0.5, 2]],
  ['x^(1/3) y^(2/3)', {}, [0.5, 2], [0.5, 2]],
  ['e^(-x^2 - y^2)', {}, [-1, 1], [-1, 1]],
  ['sin x cos y', {}, [-1, 1], [-1, 1]],
  ['3x^2y - 2xy^3 + 7', {}, [-1, 1], [-1, 1]],
  ['y^x + x^x', {}, [0.5, 2], [0.5, 2]],
  ['x^2 + y^2 - k x y', { k: 2.5 }, [-1, 1], [-1, 1]],
  ['log(x + sqrt(x^2 + y^2))', {}, [0.5, 2], [0.5, 2]],
  ['1/sqrt(x^2+y^2)', {}, [0.5, 2], [0.5, 2]],
  ['abs(x - y) + x', {}, [1.2, 2], [0.1, 0.9]],
  ['exp(x) sin(y)', {}, [-1, 1], [-1, 1]],
  ['(x+y)/(x-y)', {}, [2, 3], [0.1, 1]],
  ['x y^2 e^(x/y)', {}, [0.5, 2], [0.5, 2]],
  ['sin^2 x + cos^2 y', {}, [-1, 1], [-1, 1]],
  ['pi x^2 y', {}, [-1, 1], [-1, 1]],
];

function fd(F, env, which) {
  const h = 1e-4, x = env.x, y = env.y;
  const f = (a, b) => F(Object.assign({}, env, { x: a, y: b }));
  switch (which) {
    case 'fx': return (f(x + h, y) - f(x - h, y)) / (2 * h);
    case 'fy': return (f(x, y + h) - f(x, y - h)) / (2 * h);
    case 'fxx': { const k = 1e-3; return (f(x + k, y) - 2 * f(x, y) + f(x - k, y)) / (k * k); }
    case 'fyy': { const k = 1e-3; return (f(x, y + k) - 2 * f(x, y) + f(x, y - k)) / (k * k); }
    case 'fxy': case 'fyx': { const k = 1e-3; return (f(x + k, y + k) - f(x + k, y - k) - f(x - k, y + k) + f(x - k, y - k)) / (4 * k * k); }
  }
}
let fails = 0;
for (const [src, params, xr, yr] of cases) {
  let A;
  try { A = E.analyse(src); } catch (e) { console.log('FAIL  ' + src + '  (' + e.message + ')'); fails++; continue; }
  const F = E.compile(A.f);
  const comp = { fx: E.compile(A.fx.res), fy: E.compile(A.fy.res), fxx: E.compile(A.fxx.res), fxy: E.compile(A.fxy.res), fyx: E.compile(A.fyx.res), fyy: E.compile(A.fyy.res) };
  let worst = 0, worstWhich = '';
  for (let t = 0; t < 25; t++) {
    const env = Object.assign({ x: xr[0] + rand() * (xr[1] - xr[0]), y: yr[0] + rand() * (yr[1] - yr[0]) }, params);
    for (const w of Object.keys(comp)) {
      const s = comp[w](env), n = fd(F, env, w);
      const err = Math.abs(s - n) / Math.max(1, Math.abs(n));
      if (!(err <= worst)) { worst = err; worstWhich = w + ' @ ' + env.x.toFixed(3) + ',' + env.y.toFixed(3) + ' sym=' + s + ' fd=' + n; }
    }
  }
  const ok = worst < 2e-3;
  if (!ok) fails++;
  console.log((ok ? 'ok  ' : 'FAIL') + '  ' + src);
  if (!VERBOSE && ok) continue;
  console.log('      f   = ' + E.tex(A.f));
  console.log('      fx  = ' + E.tex(A.fx.res));
  console.log('      fy  = ' + E.tex(A.fy.res));
  console.log('      fxx = ' + E.tex(A.fxx.res));
  console.log('      fxy = ' + E.tex(A.fxy.res) + (A.mixedSame ? '   [= fyx symbolically]' : '   fyx = ' + E.tex(A.fyx.res)));
  console.log('      fyy = ' + E.tex(A.fyy.res));
  console.log('      lap = ' + E.tex(A.lap));
  if (!ok) console.log('      worst', worst, worstWhich);
}
console.log(fails ? fails + ' of ' + cases.length + ' functions FAILED' : 'all ' + cases.length + ' functions passed (6 derivatives each, 25 points)');
process.exitCode = fails ? 1 : 0;
