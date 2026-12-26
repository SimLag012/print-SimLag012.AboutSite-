// Every form is one sheet of ROWS x COLS cells. A closed seam joins its cells without a trace, an open one gives slabs or blocks.
// A pose says where the sheet is at each point of its length: centre line, direction and width of the cross-section, and how far that
// cross-section is rolled up. A morph blends poses, so the glass turns, rolls and splits instead of being squashed.
export const ROWS = 6
export const COLS = 7

// plan: half length, half depth of one row, thickness, edge radius. cut: outer corner, cell corner, distance between open rows, slit
// between open columns. open: rows, columns. look: frost, film, lamps, facets.
export const FORMS = {
  blade: { id: 0, plan: [0.360, 0.075, 0.050, 0.020], cut: [0.065, 0, 0, 0], open: [0, 0], look: [0.34, 0, 0, 0] },
  rack: { id: 1, plan: [0.98, 0.56, 0.115, 0.022], cut: [0.03, 0.12, 0.262, 0], open: [1, 0], look: [0.16, 0.10, 1, 0] },
  leaf: { id: 2, plan: [1.12, 0.078, 0.034, 0.015], cut: [0.02, 0, 0, 0], open: [0, 0], look: [0.72, 0, 0, 0] },
  soft: { id: 3, plan: [0.95, 0.078, 0.026, 0.012], cut: [0.02, 0, 0, 0], open: [0, 0], look: [0.66, 0.30, 0, 0] },
  blocks: { id: 4, plan: [0.88, 0.108, 0.050, 0.010], cut: [0.01, 0.012, 0.250, 0.016], open: [1, 1], look: [0.14, 0, 0, 0] },
  crystal: { id: 5, plan: [0.90, 0.045, 0.90, 0.010], cut: [0.01, 0.010, 0, 0.004], open: [0, 1], look: [0.20, 0, 0, 0.35] },
  sheets: { id: 6, plan: [0.56, 0.74, 0.030, 0.012], cut: [0.03, 0.05, 0.250, 0], open: [1, 0], look: [0.22, 0.45, 0, 0] },
  blades: { id: 8, plan: [2.6, 0.075, 0.050, 0.020], cut: [0.05, 0.03, 0, 0.012], open: [0, 1], look: [0.34, 0, 0, 0] },
  pane: { id: 7, plan: [1.28, 0.1333, 0.050, 0.020], cut: [0.05, 0, 0, 0], open: [0, 0], look: [0.05, 0, 0, 0] },
}

const BY_SLUG = { afterfire: 'leaf', metashape: 'soft', homelab: 'rack', 'urban-analyzer': 'blocks', stoneks: 'crystal' }
export const formOf = (slug) => BY_SLUG[slug] ?? 'blade'

// The seven crystals of the cluster, one per column: where the foot stands, which way it points, length, half width.
export const CRYSTALS = [
  { foot: [-0.24, -0.50, 0.08], lean: [-0.95, 1, 0.20], long: 0.74, wide: 0.105 },
  { foot: [-0.18, -0.60, -0.12], lean: [-0.52, 1, -0.28], long: 1.05, wide: 0.135 },
  { foot: [-0.12, -0.62, 0.16], lean: [-0.26, 1, 0.42], long: 0.78, wide: 0.120 },
  { foot: [0.00, -0.78, 0.00], lean: [0.05, 1, 0.02], long: 1.62, wide: 0.205 },
  { foot: [0.12, -0.62, 0.17], lean: [0.34, 1, 0.40], long: 0.88, wide: 0.125 },
  { foot: [0.20, -0.60, -0.10], lean: [0.55, 1, -0.22], long: 1.18, wide: 0.145 },
  { foot: [0.26, -0.48, 0.06], lean: [1.10, 1, 0.12], long: 0.70, wide: 0.100 },
]

export const cellGlsl = /* glsl */ `
  const float ROWS = ${ROWS.toFixed(1)}, COLS = ${COLS.toFixed(1)};
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float ease(float a, float b, float x) { x = clamp((x - a) / (b - a), 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
`

export const formsGlsl = /* glsl */ `
  ${cellGlsl}
  uniform ivec2 uForm; uniform float uMorph, uTime;
  uniform vec4 uPlan[2], uCut[2]; uniform vec2 uOpen[2];
  uniform float uIris, uLeave, uTouched; uniform vec2 uTilt; // the blades: how far open, how far gone, which one the pointer is on, how they face the pointer
  uniform float uSlide[${ROWS}], uKnock[${COLS}], uAwoken;
  uniform float uChar, uGrow; // how much of the leaf has burned, how much of its green is back
  uniform float uFull, uPlinth; // the soft volume, 0 slim to 1 full; 1 when it lies flat under a person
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
    float roll;                // turn of the whole form in the picture plane
  };

  // An abstract body: one soft volume that fills and slims. Its fullest part sinks as it grows. As a plinth it is a flat round lens.
  float girth(float s) {
    float belly = 0.10 * sin(s * 2.6 + 0.4 + 0.25 * sin(uTime * 0.5)) - 0.16 * uFull * s;
    float volume = (mix(0.24, 0.52, uFull) * (1.0 + belly) + 0.008 * sin(uTime * 0.9)) * pow(max(1.0 - s * s, 0.0), 0.46) + 0.003;
    return mix(volume, 0.46 * pow(max(1.0 - s * s, 0.0), 0.5) + 0.003, uPlinth);
  }
  // Blocks rise one by one, in no visible order.
  float blockHeight(vec2 cell, float arrive) {
    float h = hash(cell * 7.3 + 2.0), middle = 1.0 - 0.13 * length(cell - vec2(3.4, 2.6));
    float order = hash(cell * 3.1 + 40.0) * 0.55;
    return mix(0.05, 0.10 + 0.72 * h * h * middle + 0.12 * h, ease(0.38 + order * 0.9, 0.62 + order * 0.65, arrive));
  }
  float thickness(int id, float plain, vec2 cell, float arrive) { return id == 4 ? blockHeight(cell, arrive) : plain; }

  Pose form(int id, float s, vec2 cell, float arrive) {
    float far = cell.y - (ROWS - 1.0) * 0.5, t = uTime * 0.22;
    Pose p = Pose(vec3(0.0), vec2(0.0), 1.0, 0.0, 1.0, 0.0, 0.0, 0.0);
    if (id == 1) {
      p.c = vec3(s * 0.98, 0.0, 0.30 * uSlide[int(cell.y)]);
      p.a = vec2(0.0, PI * 0.5);
    } else if (id == 2) {
      float blade = clamp((s + 0.60) / 1.60, 0.0, 1.0);
      p.c = vec3(s * 1.12, 0.10 * sin(s * 2.4 + 0.3), 0.20 * s * s - 0.05 + 0.03 * sin(t * 2.0 + s * 2.0));
      float wilt = uChar * (1.0 - 0.75 * uGrow);
      p.c.z += 0.10 * wilt * s;
      p.a = vec2(-0.42 + 0.42 * s + 0.05 * sin(t * 1.7) + 0.30 * wilt * s);
      p.wide = 0.030 + 1.02 * pow(max(sin(PI * pow(blade, 0.70)), 0.0), 0.92);
      p.bend = 0.55 + 2.2 * (1.0 - ease(0.55, 1.0, arrive)) + 0.10 * sin(t * 2.3 + 1.0) + 1.15 * wilt;
      p.pleat = 0.030 * wilt;
      p.crease = 0.13 * smoothstep(-0.6, -0.2, s);
      p.roll = 0.62;
    } else if (id == 3) {
      p.c = mix(vec3(s * mix(0.86, 0.80, uFull), 0.0, 0.05 * sin(s * 2.0 + t * 2.0)), vec3(s * 0.045 - 0.905, 0.0, 0.0), uPlinth);
      p.a = vec2(PI);
      p.wide = girth(s) * PI / (ROWS * planY);
      p.bend = PI * 2.0;
      p.flatten = mix(0.86, 1.0, uPlinth);
      p.roll = PI * 0.5 - 0.16 * (1.0 - uPlinth);
    } else if (id == 4) {
      p.c = vec3(s * 0.88, -0.45 + 0.5 * blockHeight(cell, arrive), 0.0);
      p.a = vec2(PI * 0.5);
    } else if (id == 5) {
      p.c = vec3(s * 0.90, 0.0, 0.0);
      p.a = vec2(PI * 0.5);
    } else if (id == 6) {
      p.c = vec3(s * 0.56 + far * 0.13, 0.015 * sin(t * 2.0 + far), 0.0);
      p.a = vec2(PI * 0.5, 0.0);
    } else if (id == 7) {
      p.c = vec3(s * uPane, 0.0, 0.0);
    }
    return p;
  }
  // One of the seven blades of the iris, one for each stop. along and y: -1..1 across the blade.
  vec3 blade(int i, float along, float y) {
    float n = float(i), shut = 1.0 - uIris, gone = ease(0.05 * n - 0.05, 0.40 + 0.05 * n, uLeave) * float(i > 0);
    float angle = (n + 0.5) / COLS * 2.0 * PI + 0.10 * sin(uTime * 0.35) + 1.25 * shut + 0.9 * gone;
    vec2 ray = vec2(cos(angle), sin(angle)), side = vec2(-ray.y, ray.x);
    float reach = 0.66 + 0.30 * y - 0.16 * along - 0.12 * along * along - 0.42 * shut + 0.05 * float(abs(uTouched - n) < 0.5);
    vec3 p = vec3(ray * reach + side * along * (0.52 + 0.14 * y), 0.16 * along + 0.10 * y * y - 0.05);
    p.z += dot(p.xy, uTilt);
    p.xy -= uTilt * p.z;
    return p + vec3(ray * 6.0, 1.6) * gone;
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
    p.roll = mix(A.roll, B.roll, move);
    return p;
  }
  const vec3 FOOT[${COLS}] = vec3[${COLS}](${CRYSTALS.map(({ foot }) => `vec3(${foot.map((v) => v.toFixed(3))})`).join(', ')});
  const vec3 LEAN[${COLS}] = vec3[${COLS}](${CRYSTALS.map(({ lean }) => `vec3(${lean.map((v) => v.toFixed(3))})`).join(', ')});
  const vec2 SIZE[${COLS}] = vec2[${COLS}](${CRYSTALS.map(({ long, wide }) => `vec2(${long.toFixed(3)}, ${wide.toFixed(3)})`).join(', ')});
  // A block of the sheet cut into a crystal: eight sides and a point. q: -1..1 across the block, angle: of its rim, from the foot (-90)
  // to the tip (90 degrees). frame: across, across, along. up: 0 at the foot, 1 at the tip.
  vec3 crystal(int i, vec2 q, float angle, out mat3 frame, out float up) {
    vec3 along = normalize(LEAN[i] + vec3(uKnock[i] * 0.9, 0.0, uKnock[i] * 0.4));
    float turn = float(i) * 1.9 + 0.35, k = clamp((abs(angle) - 0.245) / 1.32, 0.0, 1.0), wide;
    vec3 side = vec3(cos(turn), 0.0, sin(turn));
    side = normalize(side - along * dot(side, along));
    frame = mat3(side, cross(along, side), along);
    if (angle > 0.0) { up = mix(0.70 + 0.05 * sin(turn * 3.0), 1.0, k); wide = mix(0.90, 0.015, k); }
    else { up = mix(0.16, 0.0, k); wide = mix(1.0, 0.30, k); }
    q = clamp(q * vec2(1.14, 1.05), -1.0, 1.0); // closes the slits that the sheet leaves at the corners of a block
    q /= max(1.0, (abs(q.x) + abs(q.y)) / 1.36);
    vec3 at = FOOT[i] + frame * vec3(q * SIZE[i].y * wide, up * SIZE[i].x);
    at.y += 0.025 * sin(uTime * 0.6) - uKnock[i] * 0.3;
    // Once the cave is there it shrinks away towards the far wall, where the crystals of the game are.
    return at * (1.0 - uAwoken) + vec3(0.25, 0.30, -1.5) * uAwoken;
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
    vec3 deepRow = direction(p.a.x - PI * 0.5), deepOwn = direction(p.a.y - PI * 0.5);
    vec3 q = p.c + direction(p.a.x) * e.x + deepRow * e.y * p.flatten + direction(p.a.y) * o.x + deepOwn * (o.y * p.flatten + fold);
    float c = cos(p.roll), z = sin(p.roll);
    return vec3(c * q.x - z * q.y, z * q.x + c * q.y, q.z);
  }
`
