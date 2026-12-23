/*
 * Illustrations as SVG markup: a pictogram for every application example and the
 * figures of the "Learn" section. Colours come from CSS classes (light / dark):
 *   m metal · m2 second metal part · o O-ring · f fluid · h hot / pressure · l thin line
 * Figures move through CSS animations on the an-* classes; those only run while the
 * figure is on screen (.play) and never when the visitor prefers reduced motion.
 * They are schematic, not to scale.
 */
(function (root) {
  'use strict';

  const pic = (body) => `<svg viewBox="0 0 96 56" aria-hidden="true" focusable="false">${body}</svg>`;
  const dots = (pts, r = 3.2) => pts.map(([x, y]) => `<circle class="o" cx="${x}" cy="${y}" r="${r}"/>`).join('');
  const arrow = (x, y, dx, dy = 0) => {
    const n = Math.hypot(dx, dy), ux = dx / n, uy = dy / n, ex = x + dx, ey = y + dy;
    const p = (a, b) => `${+(ex - ux * a - uy * b).toFixed(1)} ${+(ey - uy * a + ux * b).toFixed(1)}`;
    return `<path class="ar" d="M${x} ${y}L${p(4, 0)}"/><path class="ah" d="M${ex} ${ey}L${p(6, 3.2)}L${p(6, -3.2)}Z"/>`;
  };

  const PICTO = {
    'cyl-piston': pic(`<path class="f" d="M12 14H42V42H12Z"/><path class="m" d="M6 8H90V14H6ZM6 42H90V48H6ZM6 8H12V48H6Z"/><path class="m2" d="M42 15H56V41H42ZM56 25H92V31H56Z"/>${dots([[49, 15.5], [49, 40.5]])}${arrow(18, 28, 18)}`),
    'cyl-rod': pic(`<path class="f" d="M6 14H40V42H6Z"/><path class="m" d="M6 8H64V23H40V14H6ZM6 48H64V33H40V42H6Z"/><path class="m2" d="M4 24H92V32H4Z"/>${dots([[52, 21.5], [52, 34.5]])}${arrow(12, 19, 20)}`),
    'valve-plug': pic(`<path class="m" d="M8 6H34V50H8ZM62 6H88V50H62Z"/><path class="f" d="M34 40H62V52H34Z"/><path class="m2" d="M28 4H68V10H61V40H35V10H28Z"/>${dots([[35.5, 25], [60.5, 25]])}${arrow(48, 53, 0, -11)}`),
    'boss-port': pic(`<path class="m" d="M8 26H33L38 33V52H8ZM88 26H63L58 33V52H88Z"/><path class="m2" d="M26 8H70V22H60V52H36V22H26ZM40 2H56V8H40Z"/><path class="l" d="M37 38L59 35M37 43L59 40M37 48L59 45"/>${dots([[34, 25.5], [62, 25.5]])}`),
    'cover-round': pic(`<circle class="m" cx="48" cy="28" r="25"/><circle class="m2" cx="48" cy="28" r="18.5"/><circle class="or" cx="48" cy="28" r="14.5"/>${[0, 60, 120, 180, 240, 300].map((a) => `<circle class="hole" cx="${(48 + 21.8 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(28 + 21.8 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="1.7"/>`).join('')}`),
    'lid-rect': pic(`<rect class="m" x="8" y="6" width="80" height="44" rx="8"/><rect class="or" x="19" y="14" width="58" height="28" rx="8"/><circle class="hole" cx="14.5" cy="12.5" r="1.8"/><circle class="hole" cx="81.5" cy="12.5" r="1.8"/><circle class="hole" cx="14.5" cy="43.5" r="1.8"/><circle class="hole" cx="81.5" cy="43.5" r="1.8"/>`),
    'bearing-cap': pic(`<path class="m" d="M20 5H58V21H34V16H20ZM20 51H58V35H34V40H20Z"/><path class="m2" d="M4 22H92V34H4Z"/><circle class="ball" cx="27" cy="18.6" r="3"/><circle class="ball" cx="27" cy="37.4" r="3"/>${dots([[46, 20], [46, 36]])}`),
    'as568-piston': pic(`<path class="m" d="M6 6H90V12H6ZM6 44H90V50H6Z"/><path class="m2" d="M24 13H72V43H24Z"/>${dots([[48, 13.6], [48, 42.4]])}<text x="48" y="31.5" text-anchor="middle">Ø 2 in</text>`),
    vacuum: pic(`<path class="m" d="M6 22H34V6H40V50H34V34H6V29H34V27H6Z"/><path class="m2" d="M42 6H48V22H90V27H48V29H90V34H48V50H42Z"/>${dots([[41, 14], [41, 42]])}${arrow(41, -1, 0, 9)}${arrow(41, 57, 0, -9)}`),
    steam: pic(`<path class="m" d="M20 26H76V32H70V52H26V32H20Z"/><path class="m2" d="M18 18H78V25H18ZM42 12H54V18H42Z"/><path class="f" d="M32 34H64V52H32Z"/>${dots([[29, 25.5], [67, 25.5]])}<path class="w" d="M40 48c-3-4 3-6 0-10M48 48c-3-4 3-6 0-10M56 48c-3-4 3-6 0-10"/>`),
    fuel: pic(`<path class="m" d="M10 28H34V22H62V28H86V52H10Z"/><path class="m2" d="M28 8H68V20H28Z"/><path class="f" d="M38 24H58V52H38Z"/>${dots([[35, 21.4], [61, 21.4]])}<path class="drop" d="M48 30c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"/>`),
    'dovetail-door': pic(`<rect class="m" x="8" y="4" width="66" height="48" rx="3"/><rect class="or" x="16" y="10" width="50" height="36" rx="9"/><circle class="m2" cx="41" cy="28" r="7"/><path class="m2" d="M77 12H84V20H77ZM77 36H84V44H77Z"/>`),
    'dovetail-valve': pic(`<path class="m" d="M8 32H34L30 44H44L40 32H56L52 44H66L62 32H88V52H8Z"/><path class="m2" d="M22 16H74V31H22ZM43 2H53V16H43Z"/>${dots([[37, 37], [59, 37]], 5)}`),
  };

  // ----- Learn section: principles -----
  const fig = (body, vb = '0 0 320 170') => `<svg class="fig" viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;
  const GROOVE = '<path class="m" d="M10 72H112V134H208V72H310V162H10Z"/>';
  const LID = '<path class="m2" d="M10 8H310V66H10Z"/>';
  const PRINCIPLE = {
    squeeze: fig(`${GROOVE}<g class="an-lid">${LID}</g><ellipse class="o an-squeeze" cx="160" cy="98" rx="42" ry="34"/><path class="ct an-contact" d="M130 66C138 38 182 38 190 66Z"/><path class="ct an-contact" d="M130 134C138 160 182 160 190 134Z"/>`),
    pressure: fig(`<path class="f an-fluid" d="M10 62H160V134H112V76H10Z"/><path class="m" d="M10 76H112V134H208V76H310V162H10Z"/><path class="m2" d="M10 8H310V62H10Z"/><rect class="o an-push" x="118" y="62" width="84" height="72" rx="31"/><path class="ct an-contact" d="M134 62C142 30 184 30 192 62Z"/><g class="an-arrows">${arrow(18, 69, 38)}${arrow(64, 69, 38)}</g>`),
    fill: fig(`<path class="void" d="M112 66H208V134H112Z"/>${GROOVE}${LID}<rect class="o an-swell" x="124" y="66" width="72" height="68" rx="30"/><path class="l" d="M112 146H208M112 141V151M208 141V151"/>`),
    stretch: fig(`<circle class="m2" cx="160" cy="85" r="52"/><circle class="gl" cx="160" cy="85" r="52"/><circle class="or an-stretch" cx="160" cy="85" r="60"/>`),
    gap: fig(`<path class="f" d="M10 62H160V134H112V76H10Z"/><path class="m" d="M10 76H112V134H208V76H310V162H10Z"/><path class="m2" d="M10 8H310V62H10Z"/><path class="o" d="M152 62H208V134H152C124 134 118 118 118 98S124 62 152 62Z"/><path class="nib an-nib" d="M206 62H250C256 62 256 74 250 74H208L206 84Z"/>${arrow(40, 69, 52)}`),
    heat: fig(`${GROOVE}${LID}<rect class="o an-heat" x="118" y="66" width="84" height="68" rx="30"/><g transform="translate(262 22)"><path class="tube" d="M0 0a7 7 0 0 1 14 0V70a13 13 0 1 1-14 0Z"/><rect class="merc an-merc" x="4" y="4" width="6" height="74"/><circle class="merc" cx="7" cy="81" r="8"/></g>`),
  };

  // ----- Learn section: failure modes (left: section of the ring, right: piece of the ring) -----
  const ARC = 'M150 132C168 62 250 34 306 58'; // centreline of the ring segment
  /** Point on the segment's curve at t (0–1), moved sideways by d (positive = inner edge of the ring). */
  function onArc(t, d) {
    const P = [[150, 132], [168, 62], [250, 34], [306, 58]], u = 1 - t;
    const mix = (w) => [0, 1].map((i) => P.reduce((a, q, j) => a + q[i] * w[j], 0));
    const [x, y] = mix([u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]);
    const [dx, dy] = mix([-3 * u * u, 3 * u * u - 6 * u * t, 6 * u * t - 3 * t * t, 3 * t * t]);
    const n = Math.hypot(dx, dy);
    return `${(x - dy / n * d).toFixed(1)} ${(y + dx / n * d).toFixed(1)}`;
  }
  // chewed inner edge: a saw-tooth cut out of the band
  const CHEW = [0, 8, 2, 11, 5, 13, 1, 9, 3, 12, 4, 7, 0, 10, 2, 13, 6, 9, 1, 11, 3, 8, 0];
  const chewed = `M${onArc(0.1, 22)}` + CHEW.map((c, i) => `L${onArc(0.1 + 0.8 * i / (CHEW.length - 1), 18 - c)}`).join('') + `L${onArc(0.9, 22)}`
    + [0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2].map((t) => `L${onArc(t, 24)}`).join('') + 'Z';
  /** Lines across the band from sideways position a to b, slanted by k. */
  const across = (ts, a, b, k = 0) => ts.map((t, i) => `M${onArc(t, a)}L${onArc(Math.min(1, t + k), Array.isArray(b) ? b[i % b.length] : b)}`).join('');
  const span = (n, a = 0.05, b = 0.95) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
  const worn = (d) => `<path class="flat" d="M${span(24, 0, 1).map((t) => onArc(t, d)).join('L')}"/>`;
  const seg = (over) => `<path class="rb" d="${ARC}"/><path class="rs" d="${ARC}" transform="translate(-4 -9)"/>${over}`;
  const FAILURE = {
    set: fig(`<circle class="free" cx="66" cy="84" r="40"/><rect class="o" x="17" y="56" width="98" height="56" rx="26"/><path class="hot" d="M42 56H90M42 112H90"/>${seg(worn(-13) + worn(13))}`),
    extrusion: fig(`<circle class="free" cx="66" cy="84" r="40"/><path class="o" d="M66 44C88 44 98 54 100 60l-9 3 14 5-11 7 13 6-14 6 11 8-13 5 5 9C88 119 78 124 66 124A40 40 0 0 1 66 44Z"/>${seg(`<path class="gash" d="${chewed}"/>`)}`),
    spiral: fig(`<circle class="o" cx="66" cy="84" r="40"/><path class="cut" d="M66 84C80 74 92 60 94 56M66 84C50 90 38 104 36 110"/>${seg(`<path class=\"cut\" d=\"${across(span(10, 0.03, 0.85), -17, 12, 0.09)}\"/>`)}`),
    abrasion: fig(`<circle class="free" cx="66" cy="84" r="40"/><path class="o" d="M34 60H98A40 40 0 1 1 34 60Z"/><path class="hot" d="M34 60H98"/>${seg(`${worn(-12)}<path class=\"scr\" d=\"${span(9, 0.06, 0.86).map((t) => `M${onArc(t, -14)}L${onArc(t + 0.07, -10)}`).join('')}\"/>`)}`),
    decompression: fig(`<circle class="o" cx="66" cy="84" r="40"/><path class="cut" d="M46 78q14-10 26 2M62 98q16 6 26-6M50 100q6 6 12 4M72 64q8 0 12 8"/>${seg('<g class="blis"><circle cx="164" cy="98" r="6"/><circle cx="186" cy="78" r="4"/><circle cx="196" cy="64" r="7"/><circle cx="222" cy="58" r="4"/><circle cx="240" cy="47" r="6"/><circle cx="268" cy="52" r="5"/><circle cx="288" cy="46" r="4"/></g>')}`),
    installation: fig(`<path class="o" d="M66 44A40 40 0 1 1 31 65L58 82 40 51A40 40 0 0 1 66 44Z"/><path class="hot" d="M31 65L58 82 40 51"/>${seg('<path class="gash" d="M196 48l20 26 8-32Z"/><path class="rb2" d="M206 34c6-14 20-16 30-10"/>')}`),
    ageing: fig(`<circle class="o" cx="66" cy="84" r="40"/><path class="cut" d="M66 44l-3 13 5 8M94 56l-10 8-1 9M106 84l-14-1M94 112l-9-10M66 124l2-14-5-7M38 112l10-9M26 84l13 2M38 56l9 11"/>${seg(`<path class=\"cut\" d=\"${across(span(14, 0.04, 0.96), -17, [-4, 3, -8, 6], 0.015)}\"/>`)}`),
  };

  const Art = { PICTO, PRINCIPLE, FAILURE };
  if (typeof module !== 'undefined' && module.exports) module.exports = Art;
  else root.Art = Art;
})(typeof window !== 'undefined' ? window : globalThis);
