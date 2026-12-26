// Every form is one sheet of ROWS x COLS cells. A closed seam joins its cells without a trace, an open one gives slabs or blocks.
// A pose says where the sheet is at each point of its length: centre line, direction and width of the cross-section, and how far that
// cross-section is rolled up. A morph blends poses, so the glass turns, rolls and splits instead of being squashed.
export const ROWS = 6
export const COLS = 7

// plan: half length, half depth of one row, thickness, edge radius. cut: outer corner, cell corner, distance between open rows, slit
// between open columns. open: rows, columns. look: frost, film, lamps, facets.
// radius: for hovering and for leader lines on the page.
export const FORMS = {
  ribbon: { id: 0, plan: [1.40, 0.078, 0.050, 0.022], cut: [0.42, 0, 0, 0], open: [0, 0], look: [0.72, 1, 0, 0], radius: 1.25 },
  rack: { id: 1, plan: [0.98, 0.56, 0.115, 0.022], cut: [0.03, 0.12, 0.262, 0], open: [1, 0], look: [0.10, 0.12, 1, 0], radius: 1.1 },
  leaf: { id: 2, plan: [1.12, 0.078, 0.034, 0.015], cut: [0.02, 0, 0, 0], open: [0, 0], look: [0.72, 0, 0, 0], radius: 1.1 },
  body: { id: 3, plan: [1.00, 0.078, 0.026, 0.012], cut: [0.02, 0, 0, 0], open: [0, 0], look: [0.74, 0, 0, 0], radius: 0.9 },
  blocks: { id: 4, plan: [0.88, 0.108, 0.050, 0.010], cut: [0.01, 0.012, 0.250, 0.016], open: [1, 1], look: [0.14, 0, 0, 0], radius: 1.05 },
  steps: { id: 5, plan: [1.12, 0.062, 0.270, 0.007], cut: [0.01, 0.007, 0, 0.002], open: [0, 1], look: [0.30, 0, 0, 1], radius: 1.1 },
  sheets: { id: 6, plan: [0.56, 0.74, 0.030, 0.012], cut: [0.03, 0.05, 0.250, 0], open: [1, 0], look: [0.22, 0.45, 0, 0], radius: 0.95 },
  pane: { id: 7, plan: [1.28, 0.1333, 0.050, 0.020], cut: [0.05, 0, 0, 0], open: [0, 0], look: [0.05, 0, 0, 0], radius: 1.3 },
}

const BY_SLUG = { afterfire: 'leaf', metashape: 'body', homelab: 'rack', 'urban-analyzer': 'blocks', stoneks: 'steps' }
export const formOf = (slug) => BY_SLUG[slug] ?? 'ribbon'

export const cellGlsl = /* glsl */ `
  const float ROWS = ${ROWS.toFixed(1)}, COLS = ${COLS.toFixed(1)};
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float ease(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
`

export const formsGlsl = /* glsl */ `
  ${cellGlsl}
  uniform ivec2 uForm; uniform float uMorph, uTime;
  uniform vec4 uPlan[2], uCut[2]; uniform vec2 uOpen[2];
  uniform vec4 uPull; // the pointer: where along the ribbon, how far in x, y and z
  uniform float uSlide[${ROWS}];
  uniform float uPane; // half width of the pane that carries a screenshot
  const float PI = 3.14159265;
  float planY; // half depth of a row at this vertex

  // The change runs along the glass as a wave, from the right end to the left.
  float wave(float s) { return clamp(uMorph * 1.7 - (0.5 - 0.5 * s) * 0.7, 0.0, 1.0); }

  struct Pose {
    vec3 c;      // centre line
    vec2 a;      // angle of the row offsets, angle of a row's own width (0 up, half pi away from the camera)
    float wide, bend, flatten; // width factor, total turn of the cross-section (two pi closes it), depth factor
    float pleat, crease;       // folds across the sheet, fold along its middle
    float groove;              // line down the front and back of a closed form
    float roll;                // turn of the whole form in the picture plane
  };

  float swell(float a, float b, float x) { return smoothstep(a, b, x); }
  // A person reduced to an idol: closed legs, hips, waist, shoulders, neck, head. Belly and hips fill and slim, slowly.
  float fill() { return 0.5 - 0.5 * cos(uTime * 0.55 + 0.5); }
  float girth(float s) {
    float full = fill();
    float r = mix(0.075, 0.125 + 0.012 * full, swell(-0.96, -0.66, s));
    r = mix(r, 0.112 + 0.015 * full, swell(-0.66, -0.48, s));
    r = mix(r, 0.222 + 0.060 * full, swell(-0.48, -0.06, s));
    r = mix(r, 0.158 + 0.120 * full, swell(-0.06, 0.18, s));
    r = mix(r, 0.262 + 0.020 * full, swell(0.16, 0.47, s));
    r = mix(r, 0.066 + 0.010 * full, swell(0.49, 0.625, s));
    float head = (s - 0.815) / 0.178, low = max((-0.92 - s) / 0.08, 0.0);
    head = 0.128 * sqrt(max(1.0 - head * head, 0.0));
    r *= 1.0 - swell(0.64, 0.80, s);
    r = 0.5 * (r + head + sqrt((r - head) * (r - head) + 0.0012 * smoothstep(0.95, 0.75, s)));
    return r * sqrt(max(1.0 - low * low, 0.0)) + 0.004;
  }
  // Blocks rise one by one, in no visible order.
  float blockHeight(vec2 cell, float arrive) {
    float h = hash(cell * 7.3 + 2.0), middle = 1.0 - 0.13 * length(cell - vec2(3.4, 2.6));
    float order = hash(cell * 3.1 + 40.0) * 0.55;
    return mix(0.05, 0.10 + 0.72 * h * h * middle + 0.12 * h, ease(0.38 + order * 0.9, 0.62 + order * 0.65, arrive));
  }
  // The price line. Each step comes up a little too far and drops into its place.
  float stepHeight(float col, float arrive) {
    float goal = col < 0.5 ? -0.42 : col < 1.5 ? -0.24 : col < 2.5 ? -0.05 : col < 3.5 ? -0.19 : col < 4.5 ? 0.02 : col < 5.5 ? 0.22 : 0.42;
    float x = clamp((arrive - 0.45 - col * 0.055) / 0.2, 0.0, 1.0);
    return goal * ease(0.0, 0.72, x) + 0.06 * sin(PI * ease(0.35, 1.0, x)) * step(0.001, x);
  }
  float thickness(int id, float plain, vec2 cell, float arrive) { return id == 4 ? blockHeight(cell, arrive) : plain; }

  Pose form(int id, float s, vec2 cell, float arrive) {
    float far = cell.y - (ROWS - 1.0) * 0.5, t = uTime * 0.22;
    Pose p = Pose(vec3(0.0), vec2(0.0), 1.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0);
    if (id == 1) {
      p.c = vec3(s * 0.98, 0.0, 0.42 * uSlide[int(cell.y)]);
      p.a = vec2(0.0, PI * 0.5);
    } else if (id == 2) {
      float blade = clamp((s + 0.60) / 1.60, 0.0, 1.0);
      p.c = vec3(s * 1.12, 0.10 * sin(s * 2.4 + 0.3), 0.20 * s * s - 0.05 + 0.03 * sin(t * 2.0 + s * 2.0));
      p.a = vec2(-0.42 + 0.42 * s + 0.05 * sin(t * 1.7));
      p.wide = 0.030 + 1.02 * pow(max(sin(PI * pow(blade, 0.70)), 0.0), 0.92);
      p.bend = 0.55 + 2.2 * (1.0 - ease(0.55, 1.0, arrive)) + 0.10 * sin(t * 2.3 + 1.0);
      p.crease = 0.13 * smoothstep(-0.6, -0.2, s);
      p.roll = 0.62;
    } else if (id == 3) {
      float r = girth(s);
      p.c = vec3(s, 0.0, 0.035 * sin(s * 4.4 + 0.6) + 0.045 * fill() * exp(-pow((s - 0.06) / 0.2, 2.0)));
      p.a = vec2(PI);
      p.wide = r * PI / (ROWS * planY);
      p.bend = PI * 2.0;
      p.flatten = mix(0.80 + 0.12 * fill(), 0.62, smoothstep(0.0, 0.40, s)) + 0.50 * smoothstep(0.50, 0.64, s);
      p.groove = 0.050 * smoothstep(-0.02, -0.30, s) * smoothstep(-1.0, -0.90, s);
      p.roll = PI * 0.5;
    } else if (id == 4) {
      p.c = vec3(s * 0.88, -0.45 + 0.5 * blockHeight(cell, arrive), 0.0);
      p.a = vec2(PI * 0.5);
    } else if (id == 5) {
      p.c = vec3(s * 1.12, stepHeight(cell.x, arrive), 0.0);
      p.a = vec2(PI * 0.5);
    } else if (id == 6) {
      p.c = vec3(s * 0.56 + far * 0.13, 0.015 * sin(t * 2.0 + far), 0.0);
      p.a = vec2(PI * 0.5, 0.0);
    } else if (id == 7) {
      p.c = vec3(s * uPane, 0.0, 0.0);
    } else {
      float turn = 1.44 * ease(-1.05, -0.02, s) + 1.74 * ease(-0.40, 0.86, s) - 0.20 + 0.06 * sin(t + s * 1.6);
      float knot = exp(-pow((s + 0.10) / 0.42, 2.0));
      p.c = vec3(s * 1.36, -0.06 - 0.21 * exp(-pow((s + 0.36) / 0.36, 2.0)) + 0.27 * ease(-0.55, 0.75, s) + 0.02 * sin(t * 1.3 + s * 2.0),
        0.20 * sin(s * 2.6 + 0.5) - 0.12 * s * s);
      p.c += uPull.yzw * exp(-pow((s - uPull.x) / 0.55, 2.0));
      p.a = vec2(turn + (uPull.z - uPull.w) * 0.5 * (s - uPull.x) * exp(-pow((s - uPull.x) / 0.6, 2.0)));
      p.wide = 1.0 - 0.16 * knot + 0.10 * ease(0.1, 0.8, s);
      p.pleat = 0.060 * knot;
    }
    return p;
  }
  vec3 direction(float a) { return vec3(0.0, cos(a), -sin(a)); }

  Pose blend(float s, vec2 cell) {
    float m = wave(s), far = cell.y - (ROWS - 1.0) * 0.5;
    Pose A = form(uForm.x, s, cell, 1.0 - uMorph), B = form(uForm.y, s, cell, uMorph), p;
    float move = ease(0.0, 1.0, m), shape = ease(0.1, 0.9, m), free = 4.0 * move * (1.0 - move) * float(uForm.x != uForm.y);
    p.c = mix(A.c, B.c, move) + free * vec3(0.0, 0.05 * sin(s * 3.6 + far * 0.35), 0.10 * sin(s * 2.6 + 1.2 + far * 0.5));
    p.a = vec2(mix(A.a.x, B.a.x, ease(0.05, 0.95, m)) + free * 0.25 * s, mix(A.a.y, B.a.y, ease(0.0, 0.72, m)) + free * 0.22 * sin(s * 2.8 + far * 0.45));
    if (max(uOpen[0].x, uOpen[1].x) < 0.5) p.a.y = p.a.x;
    p.wide = mix(A.wide, B.wide, shape);
    p.bend = mix(A.bend, B.bend, shape);
    p.flatten = mix(A.flatten, B.flatten, shape);
    p.pleat = mix(A.pleat, B.pleat, shape);
    p.crease = mix(A.crease, B.crease, shape);
    p.groove = mix(A.groove, B.groove, shape);
    p.roll = mix(A.roll, B.roll, move);
    return p;
  }
  // sin(x) / x and (1 - sin(x) / x) / x, exact near zero: the normals come from second differences and show every rounding error.
  float sinc(float x) { return abs(x) < 0.2 ? 1.0 - x * x / 6.0 : sin(x) / x; }
  float lag(float x) { return abs(x) < 0.4 ? x / 6.0 - x * x * x / 120.0 : (1.0 - sin(x) / x) / x; }
  // Cross-section: an arc of half length h that turns by 2 * bend, at distance l from its middle, centred on its own weight.
  vec2 arc(float l, float h, float bend) {
    float k = bend * l / h;
    return vec2(l * sinc(k), l * sin(k * 0.5) * sinc(k * 0.5) - h * lag(bend));
  }
  // rowAt: where the middle of this row sits across the sheet; y: position inside the row; whole: half width of the joined sheet.
  vec3 surface(Pose p, float s, float rowAt, float y, float whole) {
    float h = whole * p.wide, bend = p.bend * 0.5, at = rowAt * p.wide, v = (rowAt + y) / whole;
    vec2 e = arc(at, h, bend), o = arc(at + y * p.wide, h, bend) - e;
    float fold = p.pleat * sin(v * 6.5 + s * 5.0 + 0.4) + p.crease * p.wide * (sqrt(v * v + 0.004) - 0.4);
    fold += p.groove * (exp(-v * v / 0.006) - exp(-(1.0 - abs(v)) * (1.0 - abs(v)) / 0.006));
    vec3 deepRow = direction(p.a.x - PI * 0.5), deepOwn = direction(p.a.y - PI * 0.5);
    vec3 q = p.c + direction(p.a.x) * e.x + deepRow * e.y * p.flatten + direction(p.a.y) * o.x + deepOwn * (o.y * p.flatten + fold);
    float c = cos(p.roll), z = sin(p.roll);
    return vec3(c * q.x - z * q.y, z * q.x + c * q.y, q.z);
  }
`
