/* ============================================================
   Drawings — every line drawing on the site

   Drawn by small functions rather than kept as SVG files, so
   they all share one set of line weights and one lettering, and
   a few of them can move. Each function returns the inside of an
   <svg>; the page asks for one by name:

     <div class="dd" data-doodle="cube"></div>       a doodle
     <div class="view" data-view="waive"></div>      a project view
     <div data-view="waive" data-detail></div>       the same, cropped
                                                     to its key part
     <svg data-marks="pisa" viewBox="0 0 300 400">   notes on a photo

   See them all at components.html.

   Line conventions, as on a real drawing (styled in style.css):
     .o   outline      heavy, solid     the edge of the thing
     .v   visible      medium, solid    edges you can see
     .f   fine         light, solid     dimensions, leaders
     .h   hidden       dashed           edges behind something
     .c   centre line  long-short dash  axes of symmetry
     .hat hatching     a cut face
     .egg              shown on hover, or on a tap

   Decoration, all of it: the page reads the same if this file
   never loads.
   ============================================================ */
(function () {
  var n = function (v) { return Math.round(v * 10) / 10; };
  var rad = Math.PI / 180;

  function P(d, c, x) { return '<path class="' + (c || 'v') + '" d="' + d + '"' + (x || '') + '/>'; }
  function L(x1, y1, x2, y2, c) { return P('M' + n(x1) + ' ' + n(y1) + 'L' + n(x2) + ' ' + n(y2), c); }
  function C(x, y, r, c) { return '<circle class="' + (c || 'v') + '" cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '"/>'; }
  function E(x, y, rx, ry, c, t) { return '<ellipse class="' + (c || 'v') + '" cx="' + n(x) + '" cy="' + n(y) + '" rx="' + n(rx) + '" ry="' + n(ry) + '"' + (t ? ' transform="' + t + '"' : '') + '/>'; }
  function R(x, y, w, h, c, r) { return '<rect class="' + (c || 'v') + '" x="' + n(x) + '" y="' + n(y) + '" width="' + n(w) + '" height="' + n(h) + '" rx="' + (r || 0) + '"/>'; }
  function poly(pts, c, open) { return P('M' + pts.map(function (p) { return n(p[0]) + ' ' + n(p[1]); }).join('L') + (open ? '' : 'Z'), c); }
  function G(s, c, t) { return '<g' + (c ? ' class="' + c + '"' : '') + (t ? ' transform="' + t + '"' : '') + '>' + s + '</g>'; }

  function T(x, y, s, a, size, rot) {
    var lines = [].concat(s), fs = size || 14;
    return '<text class="t" x="' + n(x) + '" y="' + n(y) + '" font-size="' + fs + '" text-anchor="' + (a || 'start') + '"' +
      (rot ? ' transform="rotate(' + rot + ' ' + n(x) + ' ' + n(y) + ')"' : '') + '>' +
      lines.map(function (l, i) { return '<tspan x="' + n(x) + '" dy="' + (i ? fs * 1.12 : 0) + '">' + l + '</tspan>'; }).join('') + '</text>';
  }
  /* Slender filled arrowhead, tip at x,y, pointing along ang (radians). */
  function A(x, y, ang) {
    var l = 9, w = 2.3, bx = x - Math.cos(ang) * l, by = y - Math.sin(ang) * l;
    return P('M' + n(x) + ' ' + n(y) + 'L' + n(bx - Math.sin(ang) * w) + ' ' + n(by + Math.cos(ang) * w) +
      'L' + n(bx + Math.sin(ang) * w) + ' ' + n(by - Math.cos(ang) * w) + 'Z', 'a');
  }
  /* Dimension: arrows both ends, broken in the middle for the figure. */
  function dim(x1, y1, x2, y2, s, gap, size) {
    var a = Math.atan2(y2 - y1, x2 - x1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2, g = (gap || 30) / 2;
    var up = Math.abs(Math.cos(a)) < 0.3, dx = Math.cos(a) * g, dy = Math.sin(a) * g, fs = size || 13;
    return L(x1, y1, mx - dx, my - dy, 'f') + L(mx + dx, my + dy, x2, y2, 'f') + A(x1, y1, a + Math.PI) + A(x2, y2, a) +
      (up ? T(mx + fs * 0.35, my, s, 'middle', fs, -90) : T(mx, my + fs * 0.35, s, 'middle', fs, a / rad));
  }
  /* Leader: hooks out of the note, runs to the thing it names. */
  function lead(x, y, tx, ty) {
    var k = tx > x ? 1 : -1, hx = x + k * Math.min(16, Math.abs(tx - x) * 0.5 + 4);
    return P('M' + n(x) + ' ' + n(y) + 'Q' + n(hx) + ' ' + n(y) + ' ' + n(tx) + ' ' + n(ty), 'f') + A(tx, ty, Math.atan2(ty - y, tx - hx));
  }

  /* ── Things ─────────────────────────────────────────────── */

  function cube(a) {
    a = (a === undefined ? 24 : a) * rad;
    var s = 25, ox = 128, oy = 112, out = '';
    var iso = function (p) { return [ox + (p[0] - p[1]) * s * 0.866, oy + (p[0] + p[1]) * s * 0.5 - p[2] * s]; };
    var rot = function (p) { return [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]; };
    var id = function (p) { return p; };
    /* one face as cells: at(u,v) maps face coords to 3D */
    function face(at, us, vs, tf, hatch) {
      var q = function (u0, v0, u1, v1) { return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(function (c) { return iso(tf(at(c[0], c[1]))); }); };
      var r = poly(q(us[0], vs[0], us[us.length - 1] + 1, vs[vs.length - 1] + 1), 'o fillp');
      us.forEach(function (u, i) { vs.forEach(function (v, j) {
        r += poly(q(u + 0.1, v + 0.1, u + 0.9, v + 0.9), hatch && (i * 2 + j * 3) % 4 === hatch - 1 ? 'v hat' : 'v');
      }); });
      return r;
    }
    var c3 = [-1.5, -0.5, 0.5], low = [-1.5, -0.5];
    out += face(function (u, v) { return [1.5, -u, v]; }, c3, low, id, 1);
    out += face(function (u, v) { return [u, 1.5, v]; }, c3, low, id, 2);
    out += poly([[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]].map(function (c) { return iso([c[0], c[1], 0.5]); }), 'v fillp');
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(function (m, i) {
      var nn = rot([m[0], m[1], 0]);
      if (nn[0] + nn[1] <= 0.02) return;
      out += face(function (u, v) { return m[0] ? [1.5 * m[0], -u * m[0], v] : [u * m[1], 1.5 * m[1], v]; }, c3, [0.5], rot, i + 1);
    });
    out += face(function (u, v) { return [u, v, 1.5]; }, c3, c3, rot, 0);
    var b = iso([-1.5, -1.5, -1.5]);
    [[1.5, -1.5, -1.5], [-1.5, 1.5, -1.5], [-1.5, -1.5, 0.4]].forEach(function (p) { var q = iso(p); out += L(b[0], b[1], q[0], q[1], 'h dim'); });
    return out;
  }
  function cubeSheet(a) {
    return G(cube(a), 'live') +
      L(128, 192, 128, 208, 'f') + L(193, 154, 200, 158, 'f') + dim(134, 204, 199, 166, '57 mm', 44, 12) +
      P('M66 40A74 26 0 0 1 178 30', 'f') + A(180, 32, 0.6) + T(112, 14, 'U', 'middle', 14) +
      G(T(8, 196, ['3×3×3', 'R U R′ U′'], 'start', 14) + lead(56, 188, 82, 170), 'egg');
  }

  function dumbbell() {
    var half = R(24, 34, 20, 92, 'o fillp', 4) + R(44, 24, 24, 112, 'o fillp', 4) + R(68, 66, 10, 28, 'v fillp') +
      R(14, 70, 10, 20, 'v fillp', 2) + P('M24 38A4 4 0 0 1 28 34H40A4 4 0 0 1 44 38V80H24Z', 'n hat') + P('M44 28A4 4 0 0 1 48 24H64A4 4 0 0 1 68 28V80H44Z', 'n hat');
    var knurl = '';
    for (var x = 84; x < 168; x += 7) knurl += L(x, 71, x + 14 > 172 ? 172 : x + 14, x + 14 > 172 ? 71 + (172 - x) * 18 / 14 : 89, 'f') + L(x + 14 > 172 ? 172 : x + 14, x + 14 > 172 ? 89 - (172 - x) * 18 / 14 : 71, x, 89, 'f');
    return G(R(78, 71, 100, 18, 'o fillp') + knurl + half + G(half, '', 'translate(256 0) scale(-1 1)'), 'lift') +
      L(2, 80, 254, 80, 'c') +
      L(68, 20, 68, 6, 'f') + L(188, 20, 188, 6, 'f') + dim(68, 10, 188, 10, 'grip', 44) +
      G(T(128, 158, 'Half section', 'middle') + '<text class="t reps" x="128" y="118" font-size="13" text-anchor="middle">one more rep</text>', 'egg');
  }

  function plate() {
    var bolts = '';
    for (var i = 0; i < 6; i++) bolts += C(110 + Math.cos(i * 60 * rad) * 26, 110 + Math.sin(i * 60 * rad) * 26, 3, 'v');
    return C(110, 110, 88, 'o fillp') + C(110, 110, 80, 'v') + C(110, 110, 40, 'v') + C(110, 110, 36, 'f') + C(110, 110, 11, 'o hat') + bolts +
      L(8, 110, 212, 110, 'c') + L(110, 8, 110, 212, 'c') +
      T(110, 64, '20 kg', 'middle', 20) + T(110, 176, 'Ø 450', 'middle', 15);
  }

  function plane() {
    var half = P('M130 34C137 36 140 44 141 54L143 82V108C142 140 136 170 133 206H130', 'o') +
      P('M143 78L236 82C243 83 245 88 244 96L240 108L143 114', 'o') +
      P('M194 110.500L196 99L240 97', 'v') + P('M148 113.500L149 101L194 99', 'v') +
      L(150, 84, 234, 87, 'h') + P('M135 190L166 193C170 194 171 198 170 202L167 207L133 208', 'o') + L(135, 200, 169, 201, 'v') +
      P('M130 62L139 66L141 76H130', 'v') + L(143, 96, 190, 96, 'h') + L(130, 114, 143, 114, 'v');
    return half + G(half, '', 'translate(260 0) scale(-1 1)') +
      G(P('M130 32C140 28 150 29 156 31C150 34 140 35 130 32C120 28 110 29 104 31C110 34 120 35 130 32Z', 'v'), 'prop') +
      E(130, 32, 30, 5, 'h') + P('M130 172V214', 'o') + L(130, 6, 130, 232, 'c') +
      L(16, 90, 16, 232, 'f') + L(244, 102, 244, 232, 'f') + dim(16, 226, 244, 226, '36′-1″', 62) +
      G(T(176, 26, ['Light aircraft', 'plan view'], 'start') + lead(172, 24, 146, 46) + T(174, 162, 'Clear prop!', 'start'), 'egg');
  }

  function paperPlane() {
    return P('M8 150C40 176 84 168 92 130C98 100 62 92 60 120C58 150 110 132 142 84', 'h fly') +
      poly([[146, 80], [226, 24], [176, 104]], 'o fillp') + poly([[146, 80], [226, 24], [164, 86]], 'v fillp') + poly([[164, 86], [168, 112], [177, 100]], 'v hat') + L(226, 24, 168, 112, 'v') +
      G(T(112, 24, 'Gate: now', 'middle') + lead(146, 22, 196, 38), 'egg');
  }

  function tornado() {
    var out = '', left = [], right = [], N = 15;
    for (var i = 0; i <= N; i++) {
      var t = i / N, y = 212 - t * 164, r = 6 + 8 * t + 62 * Math.pow(t, 2.4), x = 122 + Math.sin(t * 3.4 + 0.4) * 15 * (1 - t * 0.6), ry = r * 0.2;
      left.push([x - r, y]); right.push([x + r, y]);
      out += P('M' + n(x - r) + ' ' + n(y) + 'A' + n(r) + ' ' + n(ry) + ' 0 0 1 ' + n(x + r) + ' ' + n(y), 'h dim') +
             P('M' + n(x - r) + ' ' + n(y) + 'A' + n(r) + ' ' + n(ry) + ' 0 0 0 ' + n(x + r) + ' ' + n(y), 'v whirl');
    }
    return poly(left, 'o', 1) + poly(right, 'o', 1) + out +
      P('M14 48C22 34 38 40 44 34C54 22 72 32 84 26C100 18 118 28 134 22C152 16 168 28 182 25C200 22 208 36 222 36C232 36 238 42 240 50', 'o') +
      P('M20 52C34 46 40 50 52 46M196 46C208 50 220 46 234 54', 'v') +
      P('M84 214C78 204 90 200 92 206M150 212C160 202 166 210 160 216M100 222C108 214 116 222 126 218C136 214 142 224 152 220M70 224C76 218 82 222 86 220', 'v') +
      L(40, 226, 214, 226, 'o') + P('M52 226l-7 8M70 226l-7 8M88 226l-7 8M106 226l-7 8M124 226l-7 8M142 226l-7 8M160 226l-7 8M178 226l-7 8M196 226l-7 8M212 226l-7 8', 'f') +
      L(122, 8, 122, 240, 'c') +
      G(T(166, 146, ['Condensation', 'funnel'], 'start') + lead(163, 142, 141, 134) + T(6, 176, ['Debris', 'cloud'], 'start') + lead(50, 178, 86, 208) + T(166, 192, 'Keep back', 'start'), 'egg');
  }

  function shuttle() {
    var f = '', N = 8;
    for (var i = 0; i <= N; i++) {
      var k = i / N * 2 - 1, s = Math.sin(k * 90 * rad);
      f += L(74, 80 + s * 15, 190 - Math.abs(s) * 4, 80 + s * 46, i === 0 || i === N ? 'o' : 'v');
      if (i < N) { var s2 = Math.sin(((i + 1) / N * 2 - 1) * 90 * rad); f += P('M' + n(190 - Math.abs(s) * 4) + ' ' + n(80 + s * 46) + 'Q' + n(206) + ' ' + n(80 + (s + s2) / 2 * 47) + ' ' + n(190 - Math.abs(s2) * 4) + ' ' + n(80 + s2 * 46), 'v'); }
    }
    return P('M74 62H58C34 62 30 74 30 80C30 86 34 98 58 98H74Z', 'o hat') + R(66, 62, 8, 36, 'v fillp') + f +
      P('M108 56Q112 80 108 104M112 55Q116 80 112 105M140 48Q145 80 140 112M144 47Q149 80 144 113', 'v') +
      L(14, 80, 224, 80, 'c') + L(194, 34, 214, 34, 'f') + L(194, 126, 214, 126, 'f') + dim(210, 34, 210, 126, 'Ø 66', 40, 12) +
      G(T(52, 26, '16 feathers, goose', 'start') + lead(104, 32, 132, 52) + T(36, 136, 'Cork', 'middle') + lead(38, 122, 46, 102), 'egg');
  }

  function racket() {
    var s = '';
    for (var i = -3; i <= 3; i++) { var x = i * 9.5, y = 48 * Math.sqrt(1 - x * x / (37 * 37)); s += L(x, -y, x, y, 'f'); }
    for (var j = -4; j <= 4; j++) { var yy = j * 10, xx = 37 * Math.sqrt(1 - yy * yy / (48 * 48)); s += L(-xx, yy, xx, yy, 'f'); }
    var grip = ''; for (var g = 138; g < 184; g += 8) grip += L(-5.500, g + 5, 5.500, g, 'f');
    return G(E(0, 0, 41, 52, 'o') + E(0, 0, 37, 48, 'v') + s + P('M-9 51L-2.500 64V132M9 51L2.500 64V132', 'v') + R(-5.500, 134, 11, 54, 'o') + grip + L(0, -64, 0, 200, 'c'), 'swing', 'translate(76 74) rotate(-38)') +
      G(T(120, 40, ['Varsity', 'issue'], 'start') + lead(118, 38, 100, 52), 'egg');
  }

  function camera() {
    return P('M30 52H84L94 34H146L156 52H210A8 8 0 0 1 218 60V144A8 8 0 0 1 210 152H30A8 8 0 0 1 22 144V60A8 8 0 0 1 30 52Z', 'o fillp') +
      L(22, 70, 74, 70, 'v') + L(166, 70, 218, 70, 'v') + R(104, 40, 32, 9, 'v') + R(178, 44, 22, 8, 'v', 2) + R(40, 45, 24, 7, 'v') +
      R(182, 78, 22, 12, 'v') + P('M182 78l22 12M204 78l-22 12', 'f') +
      C(120, 104, 42, 'o fillp') + C(120, 104, 36, 'v') + C(120, 104, 27, 'v') + G(C(120, 104, 13, 'o hat'), 'iris') + C(120, 104, 20, 'h') +
      L(66, 104, 174, 104, 'c') + L(120, 24, 120, 162, 'c') +
      G(T(214, 24, 'Shutter', 'middle') + lead(204, 28, 190, 42) + T(28, 176, 'ƒ/8 and be there', 'start'), 'egg');
  }

  function circuit() {
    return L(20, 50, 52, 50) + P('M52 50l5 -11 10 22 10 -22 10 22 10 -22 10 22 5 -11', 'o') + L(112, 50, 200, 50) + L(150, 50, 150, 92) +
      L(132, 92, 168, 92, 'o') + L(132, 101, 168, 101, 'o') + L(150, 101, 150, 140) + L(136, 140, 164, 140, 'o') + L(141, 146, 159, 146, 'v') + L(146, 152, 154, 152, 'v') +
      C(17, 50, 3, 'v') + C(203, 50, 3, 'v') + C(150, 50, 2.4, 'a') + T(82, 28, 'R', 'middle') + T(178, 101, 'C') + T(6, 74, 'V in') + T(188, 74, 'V out') +
      G(T(8, 134, ['Low pass', 'ƒc = 1 / 2πRC']), 'egg');
  }

  /* A radio board: micro in the middle, header on the left, antenna on the right. */
  function pcb() {
    var pins = '', pads = '', i;
    for (i = 0; i < 8; i++) {
      var k = 67 + i * 6.3;
      pins += L(92, k, 98, k, 'v') + L(148, k, 154, k, 'v') + L(k + 34, 58, k + 34, 64, 'v') + L(k + 34, 114, k + 34, 120, 'v');
    }
    for (i = 0; i < 6; i++) pads += C(32, 63 + i * 10, 2, 'v') + C(41, 63 + i * 10, 2, 'v');
    return R(18, 24, 214, 130, 'o fillp', 7) + R(24, 30, 202, 118, 'h dim', 4) +
      [[33, 39], [217, 39], [33, 139], [217, 139]].map(function (p) { return C(p[0], p[1], 6, 'o fillp') + C(p[0], p[1], 9, 'f'); }).join('') +
      R(26, 57, 21, 62, 'v fillp') + pads + pins + R(98, 64, 50, 50, 'o fillp', 2) + R(106, 72, 34, 34, 'v hat', 1) + C(102.500, 68.500, 1.6, 'a') +
      P('M92 73.300H80L70 63H41M92 85.900H76L63 73H41M92 98.500H70L64 93H41M92 104.800H76L68 113H41', 'v sig') +
      P('M113.600 58V48L103 38H76M126.200 58V46L134 38H160M138.800 58V52L146 45H160', 'v sig') +
      C(73, 38, 3, 'v') + R(160, 34, 11, 7, 'v led') + R(160, 42, 11, 7, 'v led') + P('M171 37.500H184L190 43M171 45.500H182L190 53', 'v') + C(192, 45, 3, 'v') + C(192, 55, 3, 'v') +
      P('M154 85.900H170M184 85.900H206', 'o sig') + R(170, 81, 14, 10, 'v hat') + P('M154 78H204M154 94H204', 'h dim') + R(206, 74, 14, 24, 'v fillp') + R(220, 79, 24, 14, 'o hat') + L(248, 86, 258, 86, 'c') +
      P('M154 104.800H162L170 113V118', 'v sig') + R(162, 118, 24, 15, 'v fillp') + L(166, 133, 166, 138, 'v') + L(174, 133, 174, 138, 'v') + L(182, 133, 182, 138, 'v') + C(200, 124, 8, 'v fillp') + C(200, 124, 4, 'v') +
      P('M113.600 120V130M126.200 120V130', 'v') + R(108, 130, 24, 10, 'v fillp', 5) + P('M101 120V126L87 140H66', 'v sig') + C(63, 140, 3, 'v') + R(70, 124, 12, 6, 'v') + R(52, 124, 12, 6, 'v') +
      G(T(120, 14, 'STM32F407', 'middle') + lead(156, 10, 140, 62) + T(262, 72, ['RF', 'out'], 'end') + T(125, 174, 'Lights up, or it doesn’t', 'middle'), 'egg');
  }

  /* ── Constructions: the old random marks, now drawn with instruments ── */

  function spiral() {
    var d = '', a = 2.6;
    for (var t = 0; t <= 7.6 * Math.PI / 1.2; t += 0.18) d += (d ? 'L' : 'M') + n(90 + Math.cos(t) * a * t * 1.45) + ' ' + n(88 + Math.sin(t) * a * t * 1.45);
    return P(d, 'o') + L(4, 88, 176, 88, 'c') + L(90, 4, 90, 172, 'c') + C(90, 88, 3, 'v') + L(90, 88, 143, 35, 'f') + A(141, 37, -45 * rad) + G(T(148, 32, 'r = aθ'), 'egg');
  }
  function spring() {
    var s = '', x0 = 26, p = 20;
    for (var i = 0; i < 8; i++) { var x = x0 + i * p; s += L(x + 10, 72, x + p, 28, 'h dim') + L(x, 28, x + 10, 72, 'o') + L(x + 5, 28, x + 15, 72, 'o') + P('M' + x + ' 28a2.500 2.500 0 0 1 5 0M' + (x + 10) + ' 72a2.500 2.500 0 0 0 5 0', 'o'); }
    return G(s, 'boing') + L(6, 50, 206, 50, 'c') + L(26, 80, 26, 98, 'f') + L(188, 80, 188, 98, 'f') + dim(26, 93, 188, 93, 'free', 44) + G(T(106, 16, 'F = −kx', 'middle'), 'egg');
  }
  function sine() {
    var d = ''; for (var x = 0; x <= 170; x += 4) d += (d ? 'L' : 'M') + (20 + x) + ' ' + n(60 - Math.sin(x / 170 * Math.PI * 4) * 32);
    return P(d, 'o') + L(12, 60, 204, 60, 'f') + A(206, 60, 0) + L(20, 108, 20, 12, 'f') + A(20, 10, -90 * rad) + L(16, 28, 200, 28, 'h') + L(16, 92, 200, 92, 'h') + dim(41, 104, 126, 104, 'T', 18) + G(T(132, 20, '60 Hz'), 'egg');
  }
  function cycloid() {
    var d = '', r = 22; for (var t = 0; t <= Math.PI * 4; t += 0.16) d += (d ? 'L' : 'M') + n(14 + r * 0.7 * (t - Math.sin(t))) + ' ' + n(84 - r * (1 - Math.cos(t)));
    return P(d, 'o') + L(4, 84, 220, 84, 'v') + C(62, 62, r, 'h') + L(62, 34, 62, 90, 'c') + L(34, 62, 90, 62, 'c') + P('M8 84l-5 7M28 84l-5 7M48 84l-5 7M68 84l-5 7M88 84l-5 7M108 84l-5 7M128 84l-5 7M148 84l-5 7M168 84l-5 7M188 84l-5 7M208 84l-5 7', 'f') + G(T(112, 24, 'Cycloid', 'middle'), 'egg');
  }
  function gear() {
    var pts = [], N = 14; for (var i = 0; i < N; i++) [[-0.32, 58], [-0.17, 72], [0.17, 72], [0.32, 58]].forEach(function (q) { var a = (i + q[0]) / N * Math.PI * 2; pts.push([90 + Math.cos(a) * q[1], 90 + Math.sin(a) * q[1]]); });
    return G(poly(pts, 'o') + C(90, 90, 44, 'v') + C(90, 90, 15, 'o hat') + R(86, 70, 8, 8, 'v fillp'), 'turn') + C(90, 90, 65, 'c') + L(8, 90, 172, 90, 'c') + L(90, 8, 90, 172, 'c') + G(T(150, 26, 'Z = 14'), 'egg');
  }
  /* ── The hero drawing: the ESP32 alarm clock, its parts laid out and wired ──
     From the build itself: what is on which pin is in the AlarmClock repo. */
  function clock(narrow) {
    var out = '', keys = ['1', '2', '3', 'A', '4', '5', '6', 'B', '7', '8', '9', 'C', '✱', '0', '#', 'D'], i, x, y, r;
    /* wires first, so the parts sit on top: three to the LED strip, eight to
       the keypad, four to the LCD, two to the buzzer, five to the clock chip */
    for (i = 0; i < 3; i++) out += P('M120 ' + (66 + i * 6) + 'H' + (104 + i * 4) + 'V' + (198 - i * 4) + 'H' + (244 + i * 4) + 'V' + (228 - i * 8) + 'H258', 'v');
    for (i = 0; i < 8; i++) out += L(236, 244 + i * 8, 258, 244 + i * 8, 'v');
    for (i = 0; i < 4; i++) out += P('M' + (330 + i * 5) + ' 182V' + (212 + i * 8) + 'H322', 'v');
    out += P('M368 244V252H322', 'v') + P('M380 244V260H322', 'v');
    for (i = 0; i < 5; i++) out += L(322, 292 + i * 8, 350, 292 + i * 8, 'v');
    /* LED strip: the sunrise, dim to bright */
    out += R(120, 60, 276, 24, 'o');
    for (i = 0; i < 8; i++) {
      x = 137.5 + i * 34.4; r = 4 + i * 2.6;
      out += R(x - 7, 65, 14, 14, 'v') + C(x, 72, 3.6, 'v') + L(x, 53, x, 53 - r, i > 3 ? 'o' : 'v');
      if (i) out += L(x - 8, 54, x - 8 - r * 0.42, 54 - r * 0.72, 'v') + L(x + 8, 54, x + 8 + r * 0.42, 54 - r * 0.72, 'v');
    }
    /* LCD, 16 characters by 2, the time top left as the firmware prints it */
    out += R(120, 102, 276, 80, 'o') + R(132, 111, 252, 62, 'v');
    for (i = 0; i < 32; i++) out += R(138.5 + (i % 16) * 15, i < 16 ? 116 : 143, 14, 25, 'f');
    for (i = 0, x = []; i < 8; i++) x.push(145.5 + i * 15);
    out += '<text class="t lcd" x="' + x.join(' ') + '" y="136" font-size="22" text-anchor="middle">07:00:00</text>';
    [[126, 108], [390, 108], [126, 176], [390, 176]].forEach(function (p) { out += C(p[0], p[1], 2, 'v'); });
    /* keypad */
    out += R(108, 212, 128, 124, 'o');
    keys.forEach(function (k, i) { x = 114 + (i % 4) * 30; y = 218 + (i >> 2) * 29; out += R(x, y, 26, 25, 'v', 3) + T(x + 13, y + 18, k, 'middle', 14); });
    /* ESP32 board: pins, the radio's can and aerial, USB at the foot */
    out += R(264, 204, 52, 142, 'o fillp') + R(270, 222, 40, 42, 'v') + P('M272 218V209H278V216H284V209H290V216H296V209H302V216H308V209', 'v');
    for (i = 0; i < 16; i++) out += R(258, 210 + i * 8, 6, 4, 'v') + R(316, 210 + i * 8, 6, 4, 'v');
    out += T(290, 247, 'ESP32', 'middle', 12) + R(280, 276, 20, 20, 'v') + R(270, 322, 9, 9, 'v') + R(301, 322, 9, 9, 'v') + R(282, 332, 16, 18, 'v');
    /* buzzer */
    out += C(374, 224, 20, 'o') + C(374, 224, 14, 'v') + C(374, 224, 3, 'v');
    /* DS1302, and the coin cell that keeps it going */
    out += R(350, 282, 46, 54, 'o') + C(376, 309, 15, 'v') + C(376, 309, 11, 'v') + R(354, 304, 6, 11, 'v');
    /* what is missing, and why the thing exists */
    out += R(130, 360, 58, 24, 'h', 6) + L(126, 388, 192, 356, 'v') + L(126, 356, 192, 388, 'v');
    /* On a phone there is no room beside the parts, so the notes go above and
       below, at a size that can be read. */
    if (narrow) return out + T(204, 379, 'No snooze button', 'start', 19) +
      T(66, 2, 'LED sunrise, 15 min early', 'start', 19) + lead(88, 10, 118, 58) +
      T(66, 424, ['Keypad. Solve the', 'problem to stop it'], 'start', 19) + lead(92, 406, 112, 338) +
      T(440, 424, ['Buzzer &amp;', 'clock chip'], 'end', 19) + lead(418, 406, 388, 338);
    /* notes and dimensions */
    out += T(204, 378, 'No snooze button', 'start', 16) +
      L(108, 392, 108, 428, 'f') + L(396, 342, 396, 428, 'f') + dim(108, 420, 396, 420, 'Not to scale', 116) +
      T(-14, 40, ['LED sunrise,', 'dim to bright', 'over 15 min'], 'start', 15) + lead(88, 54, 118, 64) +
      T(-14, 136, ['LCD,', '16 &#215; 2'], 'start', 16) + lead(46, 131, 118, 136) +
      T(-14, 246, ['Keypad.', 'Solve the', 'problem to', 'stop it'], 'start', 16) + lead(54, 241, 106, 252) +
      T(420, 216, 'Buzzer', 'start', 16) + lead(417, 211, 396, 218) +
      T(420, 288, ['Clock chip.', 'Keeps time', 'without', 'Wi-Fi'], 'start', 16) + lead(417, 283, 398, 296);
    return out;
  }

  /* ── Project views ── */
  function box(x, y, w, h, s, c) { return R(x, y, w, h, c || 'o fillp') + T(x + w / 2, y + h / 2 + 5 - ([].concat(s).length - 1) * 8, s, 'middle', 15); }
  function waive(small) {
    return P('M34 92H104L120 108V218H34Z', 'o') + P('M104 92V108H120', 'v') + L(48, 128, 104, 128) + L(48, 142, 106, 142) + L(48, 156, 92, 156) + L(48, 176, 106, 176) + L(48, 190, 84, 190) + T(77, 242, 'Legal notice', 'middle', 15) +
      L(124, 155, 172, 155, 'v') + A(176, 155, 0) + box(178, 124, 104, 62, ['Ollama', 'reads it'], 'h fillp') + L(284, 155, 330, 155, 'v') + A(334, 155, 0) +
      R(336, 92, 148, 126, 'o hat') + box(346, 102, 128, 106, ['Rules engine', 'TypeScript', '105 tests'], 'v fillp') +
      L(486, 118, 540, 92, 'v') + A(543, 90, -0.45) + L(486, 155, 540, 155, 'v') + A(544, 155, 0) + L(486, 192, 540, 218, 'v') + A(543, 220, 0.45) +
      T(552, 88, ['Deadline'], 'start', 15) + T(552, 160, ['Citation'], 'start', 15) + T(552, 230, ['Remedy'], 'start', 15) +
      L(20, 155, 34, 155, 'c') + (small ? '' : T(178, 62, ['Runs locally: nothing', 'leaves the machine'], 'start', 15) + lead(200, 86, 226, 121)) +
      T(300, 276, ['Same engine, three jurisdictions'], 'start', 15) + lead(400, 262, 410, 221) + (small ? '' : R(168, 112, 124, 86, 'c'));
  }
  function ring(small) {
    var o = '', N = 10; for (var i = 0; i < N; i++) { var a = (i / N * 360 - 90) * rad; o += L(300 + Math.cos(a) * 64, 160 + Math.sin(a) * 64, 300 + Math.cos(a) * 112, 160 + Math.sin(a) * 112, 'v'); var b = a + 18 * rad; o += T(300 + Math.cos(b) * 88, 165 + Math.sin(b) * 88, String(i), 'middle', 15); }
    var h1 = 3 / N * 360 - 90, a1 = h1 * rad, a2 = (h1 + 36) * rad;
    o += P('M' + n(300 + Math.cos(a1) * 64) + ' ' + n(160 + Math.sin(a1) * 64) + 'L' + n(300 + Math.cos(a1) * 112) + ' ' + n(160 + Math.sin(a1) * 112) + 'A112 112 0 0 1 ' + n(300 + Math.cos(a2) * 112) + ' ' + n(160 + Math.sin(a2) * 112) + 'L' + n(300 + Math.cos(a2) * 64) + ' ' + n(160 + Math.sin(a2) * 64) + 'A64 64 0 0 0 ' + n(300 + Math.cos(a1) * 64) + ' ' + n(160 + Math.sin(a1) * 64) + 'Z', 'n hat');
    return C(300, 160, 112, 'o') + C(300, 160, 64, 'o') + o + L(172, 160, 428, 160, 'c') + L(300, 34, 300, 288, 'c') +
      T(470, 150, ['Head.', 'Next line', 'overwrites here'], 'start', 15) + lead(466, 158, 404, 190) + (small ? '' : T(40, 100, ['Fixed size,', 'so O(1) to', 'fetch the tail'], 'start', 15) + lead(152, 104, 208, 112)) + T(40, 262, 'No leaks', 'start', 15);
  }
  function doc(x, y, w, h, rows) {
    var o = P('M' + x + ' ' + y + 'H' + (x + w - 16) + 'L' + (x + w) + ' ' + (y + 16) + 'V' + (y + h) + 'H' + x + 'Z', 'o fillp') + P('M' + (x + w - 16) + ' ' + y + 'V' + (y + 16) + 'H' + (x + w), 'v');
    for (var i = 0; i < rows; i++) o += L(x + 12, y + 30 + i * 14, x + w - 12 - (i % 3) * 10, y + 30 + i * 14);
    return o;
  }
  function flow(x1, y1, x2, y2, c) { return L(x1, y1, x2, y2, c || 'v') + A(x2, y2, Math.atan2(y2 - y1, x2 - x1)); }
  function code(x, y, s, size) { return '<text class="t code" x="' + x + '" y="' + y + '" font-size="' + (size || 14) + '">' + s + '</text>'; }

  /* AirLink: a head seen from above, and the screens it can look at */
  function airlink(small) {
    var laptop = function (x, y, w, h) { return R(x, y, w, h, 'o fillp', 4) + R(x + 6, y + 6, w - 12, h - 12, 'v') + P('M' + (x - 13) + ' ' + (y + h + 5) + 'H' + (x + w + 13) + 'L' + (x + w + 7) + ' ' + (y + h + 13) + 'H' + (x - 7) + 'Z', 'o fillp'); };
    return laptop(177, 66, 78, 50) + laptop(282, 42, 100, 64) + R(430, 62, 36, 66, 'o fillp', 6) + R(435, 69, 26, 50, 'v') +
      P('M300 90C308 70 318 92 331 68', 'h') + P('M332 60V83L338 78L342 87L347 85L343 76H351Z', 'o fillp') +
      flow(330, 188, 330, 126, 'o') + flow(306, 194, 236, 138, 'h') + flow(354, 194, 422, 138, 'h') +
      P('M322 210Q330 197 338 210', 'o fillp') + E(330, 238, 27, 31, 'o fillp') + E(330, 241, 15, 18, 'f') + C(301, 240, 7, 'o hat') + C(359, 240, 7, 'o hat') + L(330, 194, 330, 286, 'c') +
      P('M286 218A48 48 0 0 1 298 203M374 218A48 48 0 0 0 362 203', 'f') + A(285, 220, 118 * rad) + A(375, 220, 62 * rad) +
      P('M378 232A12 12 0 0 1 378 248M386 226A21 21 0 0 1 386 254M394 220A30 30 0 0 1 394 260', 'v') +
      R(414, 206, 38, 70, 'o fillp', 7) + R(419, 213, 28, 54, 'v') + T(460, 238, ['iPhone', 'hub'], 'start', 15) +
      T(166, 258, ['AirPods read', 'each turn'], 'start', 15) + lead(268, 252, 291, 243) + T(402, 182, 'Look to switch', 'start', 15) +
      (small ? '' : T(24, 74, ['Turn and nod to', 'move, tilt to', 'scroll'], 'start', 15) + T(216, 50, 'Laptop', 'middle', 15) + T(500, 84, ['Android, too'], 'start', 15) + lead(497, 80, 470, 88) +
        T(24, 190, ['Say “air left”', 'to click'], 'start', 15));
  }

  /* CourtIQ: half a court, and the nine categories */
  function courtiq() {
    var o = R(36, 46, 220, 232, 'o') + R(112, 172, 68, 106, 'v') + P('M112 172A34 34 0 0 1 180 172', 'v') + P('M112 172A34 34 0 0 0 180 172', 'h') +
      P('M54 278V220A98 98 0 0 1 238 220V278', 'o') + C(146, 256, 7, 'v') + L(130, 266, 162, 266, 'o') + P('M116 46A30 30 0 0 0 176 46', 'v') + L(146, 40, 146, 290, 'c');
    var z = [1.4, 0.5, -0.6, 0.9, -1.1, 1.7, 0.3, -0.4, 0.7], k = ['pts', 'reb', 'ast', 'stl', 'blk', '3pm', 'fg%', 'ft%', 'to'];
    z.forEach(function (v, i) { var x = 306 + i * 34, h = Math.abs(v) * 42; o += R(x, v > 0 ? 160 - h : 160, 20, h, 'v hat') + T(x + 10, 254, k[i], 'middle', 13); });
    return o + L(296, 160, 612, 160, 'o') + L(296, 118, 612, 118, 'h dim') + L(296, 202, 612, 202, 'h dim') + T(628, 123, '+1', 'middle', 13) + T(628, 165, '0', 'middle', 13) + T(628, 207, '−1', 'middle', 13) +
      T(306, 54, 'Nine categories, one z-score', 'start', 15) + T(306, 288, 'AI narrates, never decides', 'start', 15);
  }

  /* SnapTeX: LaTeX in one side, Unicode out of the other */
  function snaptex() {
    return R(28, 44, 256, 190, 'o', 5) + L(28, 66, 284, 66) + C(40, 55, 3) + C(51, 55, 3) + C(62, 55, 3) +
      code(46, 100, '\\alpha^2 + \\beta^2') + code(46, 132, '\\int_0^1 x^2 dx') + code(46, 164, '\\sqrt{n} \\leq 2^n') + L(46, 190, 220, 190) + L(46, 206, 180, 206) +
      P('M28 238V292H284V238', 'h') + T(156, 270, 'Keeps scrolling', 'middle', 15) +
      flow(288, 126, 394, 126) + T(341, 114, 'Parser', 'middle', 15) + T(341, 150, ['never', 'throws'], 'middle', 14) +
      R(398, 78, 214, 96, 'o hat') + R(406, 86, 198, 80, 'v fillp') + code(424, 112, 'α² + β²', 16) + code(424, 134, '∫₀¹ x² dx', 16) + code(424, 156, '√n ≤ 2ⁿ', 16) +
      T(505, 62, 'Paste-ready', 'middle', 15) + flow(505, 178, 505, 216) + P('M466 222H544L552 288H458Z', 'o') + P('M486 222V212A19 19 0 0 1 524 212V222', 'v') + T(505, 262, 'The bag', 'middle', 15);
  }

  /* This site: the sheet you are reading, drawn on itself */
  function site() {
    var o = P('M206 38H434V214H206Z', 'o') + P('M213 45H427V214H213Z', 'f') + L(222, 58, 420, 58) + R(224, 74, 92, 18, 'v hat');
    [102, 111, 120, 136, 144, 152].forEach(function (y, i) { o += L(224, y, 310 - (i % 3) * 12, y); });
    o += R(338, 96, 66, 52, 'v') + P('M352 96A19 19 0 0 1 390 96', 'v') + L(224, 174, 416, 174) + L(224, 186, 416, 186) + L(224, 198, 416, 198);
    return o + P('M206 246V292H434V246', 'h') + R(200, 212, 240, 32, 'o fillp') + P('M200 219H440M200 236H440', 'f') + P('M210 212V244M214 212V244M430 212V244M426 212V244', 'f') +
      T(40, 200, ['Thinner as', 'it unrolls'], 'start', 15) + lead(132, 202, 197, 226) + T(478, 110, ['Built by hand:', 'HTML, CSS,', 'JavaScript'], 'start', 15) + lead(474, 106, 437, 122) +
      T(478, 262, 'Still to come', 'start', 15) + lead(474, 258, 437, 272) + L(206, 30, 206, 14, 'f') + L(434, 30, 434, 14, 'f') + dim(206, 24, 434, 24, 'your window', 104);
  }

  /* Hiring system: rows in, checked, modelled, ranked */
  function hiring() {
    var bars = ''; [118, 92, 70, 46].forEach(function (w, i) { bars += R(496, 88 + i * 34, w, 20, 'v hat') + T(484, 103 + i * 34, String(i + 1), 'middle', 15); });
    return doc(28, 104, 74, 96, 5) + T(65, 224, 'CSV', 'middle', 16) + flow(104, 152, 142, 152) +
      poly([[188, 110], [232, 152], [188, 194], [144, 152]], 'o') + T(188, 157, 'Valid?', 'middle', 15) + flow(188, 196, 188, 244, 'h') + T(188, 264, 'Thrown out', 'middle', 15) + T(196, 222, 'no', 'start', 14) + T(240, 142, 'yes', 'start', 14) + flow(234, 152, 284, 152) +
      box(288, 66, 136, 42, 'Company') + box(288, 131, 136, 42, 'Job') + box(288, 196, 136, 42, 'Employee') + L(356, 108, 356, 131) + L(356, 173, 356, 196) + poly([[356, 108], [362, 116], [356, 124], [350, 116]], 'v fillp') + poly([[356, 173], [362, 181], [356, 189], [350, 181]], 'v fillp') +
      flow(426, 152, 470, 152) + bars + L(494, 78, 494, 226, 'o') + T(496, 62, 'Candidates, graded', 'start', 15) + T(496, 250, 'against each other', 'start', 15);
  }

  /* City data: a Bash pipeline, drawn as one */
  function citydata() {
    var fl = function (x) { return R(x - 4, 124, 8, 52, 'o fillp'); }, drum = function (x, s) { return R(x, 114, 96, 72, 'o fillp', 6) + T(x + 48, 155, s, 'middle', 16) + fl(x - 4) + fl(x + 100); };
    return P('M34 70H116L92 116V134H140M92 134V166H140M34 70L58 116V166H92', 'o') + T(75, 54, '40,000+ rows', 'middle', 15) + E(75, 70, 41, 7, 'v') +
      P('M134 134H592M134 166H592', 'o') + L(40, 150, 626, 150, 'c') + drum(150, 'Clean') + drum(302, 'Filter') + drum(454, 'Total up') +
      flow(570, 150, 612, 150) + T(600, 104, ['Population', 'by country'], 'middle', 15) +
      P('M188 186V218M208 186V218', 'o') + R(183, 216, 30, 7, 'v fillp') + L(194, 230, 194, 236) + L(202, 234, 202, 242) + P('M170 250H226L220 288H176Z', 'o') + E(198, 250, 28, 4, 'v') + T(240, 276, 'Malformed rows', 'start', 15) +
      T(352, 232, ['grep, and a lot', 'of pipes'], 'middle', 15) + lead(352, 214, 352, 190);
  }

  /* ── Notes on the photos: a 300 x 400 frame over each one ── */
  var marks = {
    /* Upright photos are 300 × 400 with 20px notes, wide ones 400 × 300 with 15px: the same size on the page. */
    barcelona: function () { return T(134, 32, ['Under const.', 'since 1882'], 'end', 20) + lead(138, 25, 158, 17) + L(208, 8, 208, 392, 'c') + T(214, 54, 'Crane', 'start', 20) + lead(277, 48, 284, 74); },
    tunis: function () { return L(0, 40, 134, 262, 'h') + L(300, 74, 134, 262, 'h') + L(300, 372, 134, 262, 'h') + L(0, 392, 134, 262, 'h') + C(134, 262, 7, 'v') + T(152, 190, ['Vanishing pt.', '& the sea'], 'start', 20) + lead(149, 204, 138, 254); },
    pisa: function () { return L(153, 316, 153, 92, 'h') + L(153, 316, 165, 92, 'c') + P('M153 112A204 204 0 0 1 163 112.5', 'v') + T(194, 92, ['3.97°', 'off plumb'], 'start', 20) + lead(190, 94, 168, 111) + L(62, 128, 122, 128, 'f') + L(62, 312, 122, 312, 'f') + dim(74, 128, 74, 312, '56 m', 64, 20); },
    nara: function () { return T(66, 92, 'Me', 'start', 20) + lead(95, 86, 142, 98); },
    shibuya: function () { return T(16, 258, ['Everyone', 'crosses here'], 'start', 20) + lead(148, 274, 172, 322) + T(150, 42, 'Clear sky', 'middle', 20); },
    carthage: function () { return C(93, 35, 24, 'h') + T(126, 42, 'Sun', 'start', 20) + dim(196, 119, 196, 230, 'Still up', 92, 19) + L(162, 119, 204, 119, 'f') + L(168, 230, 204, 230, 'f'); },
    cats: function () { return T(16, 66, 'Pebble', 'start', 20) + lead(92, 59, 130, 36) + T(222, 240, 'Sadie', 'start', 20) + lead(218, 234, 124, 226); },
    paris: function () { return L(48, 97, 134, 97, 'f') + L(48, 330, 74, 330, 'f') + dim(58, 97, 58, 330, '330 m', 78, 20); },
    canal: function () { return T(206, 52, 'Sunset', 'start', 20) + lead(202, 46, 184, 112) + T(160, 356, 'Again', 'start', 20) + lead(186, 336, 186, 300); },
    louise: function () { return L(0, 138, 400, 138, 'c') + T(24, 166, 'Mirror line', 'start', 15) + lead(117, 161, 138, 141); },
    montreal: function () { return T(20, 96, 'Mount Royal', 'start', 15) + lead(119, 92, 134, 133); },
    grosmorne: function () { return T(20, 172, ['806 m above', 'sea level'], 'start', 15) + lead(98, 185, 106, 243); },
    sunset: function () { return T(188, 238, 'Sister', 'start', 15) + lead(241, 233, 287, 224); },
    lighthouse: function () { return T(84, 206, 'Home', 'start', 20); }
  };

  /* [whole drawing, function, the part worth showing small]
     Small means a phone, or a panel in the homepage list. Shrinking the whole
     drawing that far would take the lettering down to 8px, so the frame closes
     in on the part that matters and the lettering stays readable. */
  var WIDE = '0 8 640 292';
  var views = {
    'airlink':     [WIDE, airlink,  '160 32 356 254'],
    'waive':       [WIDE, waive,    '296 72 336 214'],
    'alarm-clock': ['-20 10 556 430', clock, '56 -18 392 472'],
    'courtiq':     [WIDE, courtiq,  '292 34 348 264'],
    'snaptex':     [WIDE, snaptex,  '300 44 330 250'],
    'tail':        [WIDE, ring,     '178 34 424 256'],
    'portfolio':   [WIDE, site,     '198.5 8 402 292'],
    'hiring':      [WIDE, hiring,   '286.5 44 366 214'],
    'citydata':    [WIDE, citydata, '292 82 356 170']
  };
  var doodles = {
    cube: ['0 0 256 216', cubeSheet], dumbbell: ['0 0 256 166', dumbbell], plate: ['0 0 220 220', plate], plane: ['0 0 290 236', plane],
    'paper-plane': ['0 0 240 180', paperPlane], tornado: ['0 0 270 244', tornado], shuttle: ['0 0 232 150', shuttle], racket: ['0 0 220 240', racket],
    camera: ['0 0 250 184', camera], circuit: ['0 0 236 160', circuit], pcb: ['0 0 264 182', pcb], spiral: ['0 0 206 176', spiral], spring: ['0 0 212 104', spring],
    sine: ['0 0 212 116', sine], cycloid: ['0 0 224 96', cycloid], gear: ['0 0 200 180', gear]
  };

  /* The hatch lives here, not in style.css: a pattern has to be in the page
     that uses it, and this saves pasting it into every one. */
  document.body.insertAdjacentHTML('afterbegin', '<svg class="defs" aria-hidden="true"><defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width="6" height="6" fill="#17395d"/><path d="M0 0V6" style="stroke:#ece8d9;stroke-width:1.1;opacity:.72"/></pattern></defs><style>.hat{fill:url(#hatch)}</style></svg>');

  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var each = function (sel, fn) { [].forEach.call(document.querySelectorAll(sel), fn); };
  var svg = function (d, arg) { return '<svg viewBox="' + d[0] + '" aria-hidden="true">' + d[1](arg) + '</svg>'; };

  /* What counts as a phone is decided in one place, on the <link> to phone.css.
     roll.js and script.js use this too. */
  var phoneCss = document.querySelector('link[href$="phone.css"]');
  var phone = window.phoneView = phoneCss && window.matchMedia ? matchMedia(phoneCss.media) : { matches: false };
  function drawViews() {
    each('[data-view]', function (el) {
      var v = views[el.getAttribute('data-view')], small = phone.matches || el.hasAttribute('data-detail');
      if (!v) return;
      if (!small) { el.innerHTML = svg(v); return; }
      /* The inner <svg> does the cropping. The outer one is free to be any
         shape without showing what lies beyond the frame. */
      var f = v[2], b = f.split(' ');
      el.innerHTML = '<svg viewBox="' + f + '" aria-hidden="true"><svg class="crop" x="' + b[0] + '" y="' + b[1] +
        '" width="' + b[2] + '" height="' + b[3] + '" viewBox="' + f + '">' + v[1](true) + '</svg></svg>';
    });
  }
  drawViews();
  if (phone.addEventListener) phone.addEventListener('change', function () { drawViews(); tick(); });
  each('[data-marks]', function (el) { var m = marks[el.getAttribute('data-marks')]; if (m) el.innerHTML = m(); });

  each('[data-doodle]', function (el) {
    var kind = el.getAttribute('data-doodle'), d = doodles[kind];
    if (!d) return;
    el.innerHTML = svg(d);
    /* A finger cannot hover, so a tap picks the doodle up and labels it;
       another tap, or a tap elsewhere, puts it down. */
    el.addEventListener('click', function () {
      var was = el.classList.contains('on');
      each('.dd.on', function (o) { o.classList.remove('on'); });
      el.classList.toggle('on', !was);
      if (was) return;
      /* It grows from its middle; slide it over if that would put it off the page. */
      var box = el.getBoundingClientRect(), half = el.offsetWidth * 0.9 + 24, mid = box.left + box.width / 2;
      var to = Math.max(half, Math.min(document.documentElement.clientWidth - half, mid));
      el.style.setProperty('--nudge', Math.round(to - mid) + 'px');
    });
    if (kind === 'cube') turnCube(el);
    if (kind === 'dumbbell') countReps(el);
  });

  document.addEventListener('click', function (e) {
    if (!e.target.closest('.dd')) each('.dd.on', function (o) { o.classList.remove('on'); });
  });

  /* One quarter turn of the top layer each time you come back to it. */
  function turnCube(el) {
    var live = el.querySelector('.live'), at = 24, busy = 0;
    el.addEventListener('pointerenter', function () {
      if (busy || calm) return;
      var from = at, t0 = 0;
      busy = requestAnimationFrame(function step(t) {
        t0 = t0 || t;
        var k = Math.min(1, (t - t0) / 700);
        at = from + 90 * (1 - Math.pow(1 - k, 4));
        live.innerHTML = cube(at);
        busy = k < 1 ? requestAnimationFrame(step) : 0;
      });
    });
  }
  function countReps(el) {
    var n = 0, out = el.querySelector('.reps');
    el.addEventListener('pointerenter', function () { n++; out.textContent = n === 1 ? 'one more rep' : n + ' reps'; });
  }

  /* The clocks keep time. */
  function tick() {
    var d = new Date(), s = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2);
    each('.lcd', function (face) { if (face.textContent !== s) face.textContent = s; });
  }
  tick(); setInterval(tick, 1000);
})();
