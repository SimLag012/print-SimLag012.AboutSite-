import { COLS, ROWS } from './forms.js'

// What each form is made of: colour of the glass, light that starts inside it, relief on its surface. Shared by the glass and its caustic.
export const FIRES = 3 // places where the leaf can be lit

export const skinGlsl = /* glsl */ `
  const int FIRES = ${FIRES};
  uniform vec3 uWash; uniform float uShotOn, uPlain;
  uniform vec3 uFire[FIRES]; uniform float uHeat, uChar, uGrow, uFull, uAwake[${ROWS}], uLit[${ROWS * COLS}], uKnock[${COLS}], uCharge, uAge;
  struct Skin { vec3 tint, glow; vec2 slope; float frost; };

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
  }
  float line(float x, float width) { x /= width; return exp(-x * x); }
  float blob(vec2 p, vec2 at, vec2 size) { p = (p - at) / size; return exp(-dot(p, p)); }

  // Afterfire: a green leaf, fire that spreads from where it was lit, char, and new green that starts along the veins.
  float veins(vec2 q) {
    float side = fract((q.x - abs(q.y) * 0.24) * 5.5 + (q.y > 0.0 ? 0.0 : 0.5)) - 0.5;
    return max(line(q.y, 0.035), 0.8 * line(side, 0.085) * smoothstep(1.0, 0.75, abs(q.y))) * smoothstep(-0.62, -0.5, q.x);
  }
  Skin leaf(vec2 q) {
    float rough = 0.30 * (noise(q * vec2(4.0, 2.2) + 3.0) - 0.5) + 0.12 * (noise(q * vec2(15.0, 6.0)) - 0.5), v = veins(q);
    float d = -1.0; // how far behind the burning line, negative ahead of it
    for (int i = 0; i < FIRES; i++) if (uFire[i].z >= 0.0) d = max(d, uFire[i].z - length((q - uFire[i].xy) * vec2(1.0, 0.42)) + rough * min(uFire[i].z * 4.0, 1.0));
    vec3 green = mix(vec3(0.10, 0.44, 0.10), vec3(0.46, 0.88, 0.24), noise(q * vec2(3.0, 2.0) + 5.0));
    vec3 dry = mix(vec3(1.30, 0.40, 0.06), vec3(1.38, 0.72, 0.18), noise(q * vec2(2.0, 1.3) + 9.0));
    float ash = noise(q * vec2(9.0, 5.0) + 20.0);
    vec3 burnt = mix(vec3(0.10, 0.045, 0.030), vec3(0.34, 0.27, 0.24), ash * uChar * (1.0 - uHeat));
    vec3 c = mix(green, dry, smoothstep(-0.30, -0.06, d));
    c = mix(c, burnt, smoothstep(-0.05, 0.03, d));
    float start = 0.10 + 0.62 * noise(q * vec2(7.0, 4.0) + 31.0) + 0.28 * (1.0 - v), shoot = smoothstep(start - 0.05, start + 0.10, uGrow * 1.3 + 0.06) * step(0.001, uGrow);
    c = mix(c, green * vec3(1.05, 1.12, 0.9), shoot * step(0.0, d));
    c = mix(c, vec3(0.30, 0.12, 0.05), smoothstep(-0.55, -0.68, q.x));
    float hot = line(d, 0.028) + 0.35 * line(d + 0.06, 0.11) + smoothstep(0.55, 0.0, d) * step(0.0, d) * smoothstep(0.60, 0.74, noise(q * vec2(34.0, 13.0) + uTime * 0.35));
    hot *= uHeat * smoothstep(-0.70, -0.55, q.x) * (0.85 + 0.15 * sin(uTime * 7.0 + q.y * 5.0));
    float e = 0.012;
    return Skin(c * (1.0 + 0.35 * v), hot * vec3(2.6, 0.70, 0.09) + shoot * step(0.0, d) * vec3(0.02, 0.07, 0.01), vec2(veins(q + vec2(e, 0.0)) - v, veins(q + vec2(0.0, e)) - v) / e * 0.018, 0.25 * uChar * (1.0 - shoot));
  }
  // Every blade has the colour of its stop: five projects, about, contact.
  Skin blade(int i) {
    vec3 c[7] = vec3[7](vec3(0.24, 0.90, 0.20), vec3(1.36, 0.34, 0.36), vec3(0.42, 0.40, 1.05), vec3(0.20, 0.74, 1.12), vec3(0.06, 0.40, 1.20), vec3(1.30, 1.02, 0.34), vec3(1.42, 0.50, 0.14));
    return Skin(c[i], vec3(0.0), vec2(0.0), 0.0);
  }
  // The rose core is what stays, the amber around it is what comes and goes.
  Skin softBody(vec2 q) {
    float amber = smoothstep(1.05 - 0.95 * uFull, 1.55 - 0.95 * uFull, 0.5 + 0.5 * sin(q.x * 3.0 + 0.9 * cos(q.y * 3.1) + uTime * 0.16) + 0.25 * uFull);
    return Skin(mix(vec3(1.10, 0.40, 0.46), vec3(1.30, 0.74, 0.36), amber), vec3(0.0), vec2(0.0), 0.0);
  }
  // Asleep, a slab is smoke with a standby lamp. Awake, light runs along it from its lamps.
  Skin slab(vec2 q, vec4 cell) {
    float on = uAwake[int(cell.w)], run = 0.55 + 0.45 * noise(vec2(q.x * 3.0 - uTime * 0.7, cell.w * 5.0));
    vec3 light = mix(vec3(0.020, 0.028, 0.040), mix(vec3(0.20, 0.13, 0.055), vec3(0.055, 0.10, 0.15), smoothstep(-0.9, 0.7, q.x)) * run, max(on, 0.0)) * min(1.0 + 3.0 * on, 1.0);
    return Skin(mix(vec3(0.52, 0.60, 0.70), vec3(0.94, 0.97, 1.0), max(on, 0.0)), light, vec2(0.0), 0.10 + 0.10 * on);
  }
  Skin blocks(vec2 q, vec4 cell, vec3 p, float tall) {
    float up = clamp(p.z / tall + 0.5, 0.0, 1.0), kind = hash(cell.zw * 5.7 + 11.0);
    vec3 c = mix(vec3(0.10, 0.34, 0.62), vec3(0.42, 0.74, 0.96), 0.55 * up + 0.45 * hash(cell.zw + 3.0));
    float lit = uLit[int(cell.w) * int(COLS) + int(cell.z)];
    return Skin(mix(c, vec3(1.2, 0.80, 0.30), lit * 0.8), lit * vec3(1.55, 0.86, 0.18) * (0.62 + 0.70 * exp(-up * 1.8)) * (0.94 + 0.06 * sin(uTime * 1.7 + kind * 40.0)), vec2(0.0), 0.0);
  }
  // Blue, with light that gathers inside: more with every good strike, most when it lets go, and calm again in the cave.
  Skin crystals(vec4 cell, vec3 p, float tall) {
    float up = clamp(p.z / tall + 0.5, 0.0, 1.0), i = cell.z;
    float cloud = noise(vec2(p.x * 13.0 + i * 5.0, up * 4.0 - uTime * 0.10)) * 0.6 + noise(vec2(p.y * 16.0 - i * 3.0, up * 9.0)) * 0.4;
    float free = smoothstep(0.0, 1.4, uAge) * (1.0 - 0.75 * smoothstep(2.6, 6.0, uAge));
    float power = 0.16 + 0.34 * uCharge * (1.0 - smoothstep(2.6, 6.0, uAge)) + 0.55 * free + 1.6 * abs(uKnock[int(i)]);
    vec3 c = mix(vec3(0.03, 0.22, 0.86), vec3(0.26, 0.80, 1.12), smoothstep(0.05, 0.95, up * 0.75 + cloud * 0.45));
    vec3 light = mix(vec3(0.02, 0.26, 0.95), vec3(0.16, 0.74, 1.05), cloud) * power * (0.35 + 0.95 * cloud * cloud + 0.35 * up) * (0.95 + 0.05 * sin(uTime * 0.9 + i));
    return Skin(c, light, vec2(0.0), 0.12 * cloud);
  }
  // The pane that opens for a project without a picture keeps a wash of that project's colour.
  Skin pane(vec2 q) {
    float wash = smoothstep(-1.1, 1.2, q.x * 0.7 - q.y * 0.6 + 0.35 * sin(q.x * 2.2 + uTime * 0.12)) * (1.0 - uShotOn);
    return Skin(mix(vec3(1.0), uWash, 0.25 + 0.75 * wash), uPlain * uWash * (0.10 + 0.32 * line(q.x + q.y * 0.45 + 0.35, 0.16) + 0.16 * line(q.x + q.y * 0.45 - 0.12, 0.05)), vec2(0.0), uPlain * (0.20 + 0.35 * wash));
  }
  Skin skin(int id, vec2 q, vec4 cell, vec3 p, float tall) {
    if (id == 0) return blade(0);
    if (id == 1) return slab(q, cell);
    if (id == 2) return leaf(q);
    if (id == 3) return softBody(q);
    if (id == 4) return blocks(q, cell, p, tall);
    if (id == 5) return crystals(cell, p, tall);
    if (id == 7) return pane(q);
    if (id == 8) return blade(int(cell.z));
    return Skin(vec3(1.0), vec3(0.0), vec2(0.0), 0.0);
  }
  Skin skinAt(ivec2 ids, float m, vec2 q, vec4 cell, vec3 p, float tall) {
    if (ids.x == ids.y || m < 0.001) return skin(ids.x, q, cell, p, tall);
    if (m > 0.999) return skin(ids.y, q, cell, p, tall);
    Skin a = skin(ids.x, q, cell, p, tall), b = skin(ids.y, q, cell, p, tall);
    return Skin(mix(a.tint, b.tint, m), mix(a.glow, b.glow, m), mix(a.slope, b.slope, m), mix(a.frost, b.frost, m));
  }
`
