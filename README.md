# Partial Derivative Visualiser

Type a surface $z = f(x, y)$. The page differentiates it symbolically, writes out every rule it used, draws the surface with its slopes, and checks its own algebra against finite differences.

**Live site: https://johnlee-27.github.io/EM-1-Mini-Project/**

[![tests](https://github.com/johnlee-27/EM-1-Mini-Project/actions/workflows/tests.yml/badge.svg)](https://github.com/johnlee-27/EM-1-Mini-Project/actions/workflows/tests.yml)

| | |
|---|---|
| Submitted by | Swarit Khanang |
| Roll No. | 26104B0053 |
| Class | F.E. EXTC B |
| Subject | EM-1, Unit III: Partial Differentiation |
| Mini project topic | No. 5, Partial derivative visualiser |

![The opening screen: function input, specimens and the submission details](docs/screenshots/masthead.jpg)

## The brief, and where each part is answered

The assignment: choose a topic, build a simple website (calculator or visual explainer) with an AI tool that solves or explains it, shows the working step by step and includes a short theory section; test it on at least five class work problems, check each by hand, correct any errors, and submit the link. Topic 5 asks for a page that *takes f(x, y), shows the first and second partial derivatives and a 3D surface*.

| Requirement | Where it is on the site |
|---|---|
| Takes $f(x, y)$ | § I. A parser that accepts textbook notation: `3xy`, `sin x cos y`, `tan^-1(y/x)`, `e^(xy)`, constants such as `a` |
| First and second partial derivatives | § III. All six: $f_x, f_y, f_{xx}, f_{xy}, f_{yx}, f_{yy}$ |
| Working, step by step | § III. Each rule named, the general form, the substituted line, then the tidied result |
| 3D surface | § II. A rotatable plate, plus a plan view with level curves and the two sections through a point |
| Short theory | § IV. Definition, geometric meaning, second order, Clairaut's theorem, stationary points |
| Tested on at least 5 problems | § V. Six standard problems, fourteen claims, checked live each time the page loads |
| Correct any errors | [Errors found during testing](#errors-found-during-testing-and-how-they-were-fixed), below |

## What the page does

**§ II, the surface.** The plate is drawn on a canvas by a small renderer written for this project: ruled mesh lines (the curves $x = \text{const}$ and $y = \text{const}$, which are exactly what partial derivatives move along), shaded top and underside, level curves on the floor. Click the plan to move the point $P$; the two sections through $P$ are drawn on the surface in red and green, with their tangent lines and, optionally, the tangent plane. Any of $f, f_x, f_y, f_{xx}, f_{xy}, f_{yy}$ can be drawn as the surface.

![Plate for log(x² + y²) with sections, plan view and tangent lines](docs/screenshots/plate.jpg)

At $P$ the page lists every derivative twice: once from the formula and once from a central difference quotient that never sees the formula. It also gives the tangent plane, or, where $f_x = f_y = 0$, classifies the point with $D = f_{xx}f_{yy} - f_{xy}^2$.

**§ III, the working.** Each derivative is worked rule by rule. Inner derivatives (the inside of a chain rule, each term of a sum) are nested underneath. The board also confirms $f_{xy} = f_{yx}$, worked independently, and prints the Laplacian $f_{xx} + f_{yy}$.

![The working for the mixed derivative of tan⁻¹(y/x), using the quotient rule](docs/screenshots/working.jpg)

**§ V, the test ledger.** For each claim the engine's answer is subtracted from the hand-worked answer and simplified, then both are evaluated at twelve random points. The stamps are computed when the page loads.

![Test ledger: six problems, fourteen claims](docs/screenshots/ledger.jpg)

The layout works on a phone: one column, every figure readable, no sideways scrolling.

<img src="docs/screenshots/phone.jpg" width="300" alt="The plate on a phone">

## Test ledger

| No. | Problem | Claim | Worked by hand |
|---|---|---|---|
| 1 | $u = x^3 + y^3 - 3axy$ | $u_x$ | $3x^2 - 3ay$ |
| | | $u_{xx}$ | $6x$ |
| | | $u_{xy}$ | $-3a$ |
| 2 | $u = \log(x^2 + y^2)$ | $u_{xx}$ | $\dfrac{2(y^2 - x^2)}{(x^2 + y^2)^2}$ |
| | | $u_{xx} + u_{yy}$ | $0$ |
| 3 | $u = \tan^{-1}(y/x)$ | $u_x$ | $-\dfrac{y}{x^2 + y^2}$ |
| | | $u_{xy}$ | $\dfrac{y^2 - x^2}{(x^2 + y^2)^2}$ |
| | | $u_{xx} + u_{yy}$ | $0$ |
| 4 | $u = x^y$ | $u_{xy}$ | $x^{y-1}(1 + y\log x)$ |
| | | $u_{yx}$ | $x^{y-1}(1 + y\log x)$ |
| 5 | $u = e^{xy}$ | $u_{xx}$ | $y^2 e^{xy}$ |
| | | $u_{xy}$ | $e^{xy}(1 + xy)$ |
| 6 | $u = e^x(x\cos y - y\sin y)$ | $u_x$ | $e^x(x\cos y - y\sin y + \cos y)$ |
| | | $u_{xx} + u_{yy}$ | $0$ |

All fourteen agree with the engine: every difference simplifies to exactly 0. Here $\log$ is the natural logarithm, as in the syllabus textbooks.

## Typing a function

| You type | It means |
|---|---|
| `x^2`, `x^(y-1)`, `x²` | Powers. Use brackets when the exponent has more than one symbol: `e^(xy)`, not `e^xy` |
| `3xy`, `3*x*y`, `(x+y)(x-y)` | Products. Juxtaposition binds tighter than `/`, so `x/2y` is $x/(2y)$ |
| `sin x`, `sin(xy)`, `sin^2 x` | sin, cos, tan, sec, cosec, cot, sinh, cosh, tanh. Without brackets a function takes the following product and stops at the next function |
| `tan^-1(y/x)`, `sin^-1 x` | Inverse trig; `arctan` and `atan` also work |
| `log`, `ln`, `exp`, `sqrt`, `abs` | `log` and `ln` both mean the natural logarithm |
| `pi`, `e`, `a`, `k` | $\pi$ and $e$ are numbers; any other letter is a constant with its own value box |

The "Read as" line under the input shows how the page understood what you typed before anything is drawn.

## How it works

There is no computer-algebra library underneath. The engine in [`src/engine.js`](src/engine.js) does the following.

1. **Parse** the input into an expression tree, following the notation rules above.
2. **Simplify to a canonical form**: flatten sums and products, collect like terms, merge powers of the same base, and keep exact rational coefficients (so $\tfrac{1}{2}$ stays $\tfrac{1}{2}$, not 0.5).
3. **Differentiate rule by rule**, recording each step: sum, constant multiple, product, quotient, power with chain, exponential, logarithmic differentiation (for $x^y$), and a table of standard derivatives. The other variable is treated as a constant throughout.
4. **Tidy each result** by generating equivalent forms (as is, expanded, common factor pulled out, combined over a common denominator) and keeping the shortest. Polynomials are kept expanded, as a textbook would write them.
5. **Print** as LaTeX (typeset by KaTeX) and as plain text, which is used if KaTeX cannot load.
6. **Check** each result by evaluating it numerically against central differences, $\dfrac{f(x_0+h,\,y_0) - f(x_0-h,\,y_0)}{2h}$ and its second-order versions.

The plots in [`src/app.js`](src/app.js) use a hand-written canvas renderer: painter's-algorithm depth sorting, Lambert shading, marching squares for the level curves, and outlier fences, so that a surface which blows up near a point is clipped instead of flattened.

## Errors found during testing, and how they were fixed

1. **A bracket dropped from a line of working.** When a negated bracket appeared inside a sum, the printer removed the brackets: for problem 6 one line read $-x\sin y - y\cos y + \sin y - \sin y$ instead of $-x\sin y - (y\cos y + \sin y) - \sin y$. Final answers were unaffected, but a student copying that line would get the sign wrong. The printer was fixed, and [`test/printer.test.js`](test/printer.test.js) now converts every printed line of working back into an expression and checks that each "=" holds (1,443 lines).
2. **Common factors were not being pulled out.** When adding, $-1 \cdot (y - 1)$ was not distributed, so $y - 1$ and $-(y - 1)$ never cancelled. This blocked results such as $x^{y-1}(1 + y\log x)$ from reaching textbook form.
3. **Infinite recursion** when expanding powers of a sum such as $(x + y)^5$.
4. **Flattened surfaces.** $f_x$ for $x^y$ reaches about $-2000$ near $x = 0.1$, which squashed everything else on the plate flat. Heights beyond six interquartile ranges are now clipped, and the caption says so.
5. **Sideways scrolling on phones**, caused by KaTeX's hidden accessibility copy of each formula escaping its scroll box.

## Run it locally

Open `index.html` in a browser. It is a single file; the fonts and KaTeX load from jsDelivr.

To change the code, edit the files in `src/` and rebuild. You need Node 18 or newer; there are no dependencies to install.

```sh
npm test        # engine against finite differences (32 functions × 6 derivatives), then the printer round-trip
npm run build   # inline src/ into index.html
npm run check   # fail if index.html is out of date with src/
```

GitHub Actions runs `npm test` and `npm run check` on every push.

```
index.html                 the built site, served by GitHub Pages
src/
  engine.js                parser, simplifier, differentiator, printers, numeric compiler
  app.js                   plates, plan view, sections, probe table, working board, ledger
  style.css                layout and palette
  index.template.html      page text, theory and structure
tools/build.js             inlines src/ into index.html
test/
  engine.test.js           every derivative against finite differences
  printer.test.js          every printed line of working is a true equation
docs/screenshots/          images used in this README
```

## Credits

- Mathematics typeset with [KaTeX](https://katex.org) (MIT licence).
- Type: [IM Fell English](https://fonts.google.com/specimen/IM+Fell+English), digitised by Igino Marini, and [Spectral](https://fonts.google.com/specimen/Spectral) by Production Type, both under the SIL Open Font Licence, served by [Fontsource](https://fontsource.org).
- Built with an AI coding assistant (Claude by Anthropic), as the assignment asks.

Swarit Khanang · Roll No. 26104B0053 · F.E. EXTC B · December 2026
