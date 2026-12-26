// What each form is made of: colour of the glass, light that starts inside it, relief on its surface. Shared by the glass and its caustic.
export const skinGlsl = /* glsl */ `
  uniform vec3 uWash; uniform float uShotOn, uPlain;
  struct Skin { vec3 tint, glow; vec2 slope; float frost; };

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
  }
  float line(float x, float width) { x /= width; return exp(-x * x); }
  float blob(vec2 p, vec2 at, vec2 size) { p = (p - at) / size; return exp(-dot(p, p)); }

  // Afterfire. Along the leaf: dry ember glass, the burning line, char, then new green, which dries again behind it.
  float veins(vec2 q) {
    float side = fract((q.x - abs(q.y) * 0.24) * 5.5 + (q.y > 0.0 ? 0.0 : 0.5)) - 0.5;
    return max(line(q.y, 0.035), 0.8 * line(side, 0.085) * smoothstep(1.0, 0.75, abs(q.y))) * smoothstep(-0.62, -0.5, q.x);
  }
  Skin leaf(vec2 q) {
    float t = uTime / 32.0, turn = t - 0.10 * sin(6.2832 * t); // slows down where all four can be seen
    float rough = 0.16 * (noise(q * vec2(4.0, 2.2) + 3.0) - 0.5) + 0.07 * (noise(q * vec2(15.0, 6.0)) - 0.5) + 0.05 * abs(q.y);
    float d = mod(q.x + rough + 0.18 + 2.0 * turn + 0.75, 2.0) - 0.75; // 0 on the burning line
    vec3 ember = mix(vec3(1.30, 0.34, 0.06), vec3(1.38, 0.62, 0.16), noise(q * vec2(2.0, 1.3) + 9.0));
    vec3 green = mix(vec3(0.16, 0.52, 0.12), vec3(0.50, 0.86, 0.26), noise(q * vec2(3.0, 2.0) + 5.0));
    vec3 c = mix(ember, vec3(0.13, 0.055, 0.035), smoothstep(-0.16, 0.015, d));
    c = mix(c, green, smoothstep(0.22, 0.52, d + 0.10 * veins(q)));
    c = mix(c, ember, smoothstep(0.88, 1.20, d));
    c = mix(c, vec3(0.30, 0.12, 0.05), smoothstep(-0.55, -0.68, q.x));
    float e = 0.012, v = veins(q);
    float hot = line(d, 0.022) + 0.30 * line(d + 0.05, 0.10) + 0.5 * line(d - 0.05, 0.05) * step(0.62, noise(q * vec2(38.0, 14.0) + uTime * 0.25));
    hot *= smoothstep(-0.70, -0.55, q.x) * (0.85 + 0.15 * sin(uTime * 2.1 + q.y * 5.0));
    return Skin(c * (1.0 + 0.35 * v), hot * vec3(2.2, 0.62, 0.09), vec2(veins(q + vec2(e, 0.0)) - v, veins(q + vec2(0.0, e)) - v) / e * 0.018, 0.0);
  }
  // The ribbon keeps its colour in the film; here only the ink that gathers in the folds.
  Skin ribbon(vec2 q) {
    float knot = blob(vec2(q.x, 0.0), vec2(-0.12, 0.0), vec2(0.40, 1.0));
    float folds = 0.5 + 0.5 * sin(q.y * 6.5 + q.x * 5.0 + 2.1);
    return Skin(mix(vec3(1.0), vec3(0.13, 0.08, 0.34), knot * (0.22 + 0.76 * folds * folds)), vec3(0.0), vec2(0.0), 0.0);
  }
  Skin body(vec2 q) {
    float warm = clamp(0.5 + 0.55 * sin(q.x * 3.4 + 0.8 * cos(q.y * 3.1) + uTime * 0.10), 0.0, 1.0);
    vec3 c = mix(vec3(1.14, 0.46, 0.50), vec3(1.26, 0.70, 0.40), warm);
    return Skin(c, vec3(0.0), vec2(0.0), 0.0);
  }
  Skin blocks(vec2 q, vec4 cell, vec3 p, float tall) {
    float up = clamp(p.z / tall + 0.5, 0.0, 1.0), kind = hash(cell.zw * 5.7 + 11.0);
    vec3 c = mix(vec3(0.10, 0.34, 0.62), vec3(0.42, 0.74, 0.96), 0.55 * up + 0.45 * hash(cell.zw + 3.0));
    // A report arrives: the block lights up quickly and fades slowly.
    float beat = uTime * 0.11 + hash(cell.zw * 9.1) * 7.0, age = fract(beat);
    float lit = step(0.72, hash(cell.zw + floor(beat) * 13.0)) * smoothstep(0.0, 0.05, age) * smoothstep(1.0, 0.45, age);
    lit = max(lit, step(0.93, kind));
    return Skin(mix(c, vec3(1.2, 0.80, 0.30), lit * 0.75), lit * vec3(1.25, 0.72, 0.16) * (0.35 + 0.65 * exp(-up * 1.8)), vec2(0.0), 0.0);
  }
  Skin steps(vec2 q, vec4 cell, vec3 p, float tall) {
    float up = p.z / tall + 0.5, bed = noise(vec2(q.x * 9.0, q.y * 2.0 + up * 2.0)) * 0.6 + noise(vec2(q.x * 26.0, q.y * 7.0 + up * 5.0)) * 0.4;
    vec3 c = mix(vec3(0.17, 0.035, 0.42), vec3(0.70, 0.42, 0.98), smoothstep(0.25, 0.85, bed * 0.7 + up * 0.35));
    float ore = line(noise(vec2(q.x * 5.0 + 4.0, q.y * 1.7 + up * 1.5)) - 0.5, 0.035) * smoothstep(0.45, 0.65, noise(q * vec2(3.0, 1.0) + 20.0));
    ore = max(ore, smoothstep(0.16, 0.0, up) * 0.8);
    return Skin(mix(c, vec3(1.35, 0.50, 0.19), ore), ore * vec3(0.16, 0.05, 0.015), vec2(0.0), 0.25 * bed);
  }
  // The pane that opens for a project without a picture keeps a wash of that project's colour.
  Skin pane(vec2 q) {
    float wash = smoothstep(-1.1, 1.2, q.x * 0.7 - q.y * 0.6 + 0.35 * sin(q.x * 2.2 + uTime * 0.12)) * (1.0 - uShotOn);
    return Skin(mix(vec3(1.0), uWash, 0.25 + 0.75 * wash), uPlain * uWash * (0.10 + 0.32 * line(q.x + q.y * 0.45 + 0.35, 0.16) + 0.16 * line(q.x + q.y * 0.45 - 0.12, 0.05)), vec2(0.0), uPlain * (0.20 + 0.35 * wash));
  }
  Skin skin(int id, vec2 q, vec4 cell, vec3 p, float tall) {
    if (id == 0) return ribbon(q);
    if (id == 1) return Skin(vec3(0.30, 0.335, 0.37), vec3(0.0), vec2(0.0), 0.0);
    if (id == 2) return leaf(q);
    if (id == 3) return body(q);
    if (id == 4) return blocks(q, cell, p, tall);
    if (id == 5) return steps(q, cell, p, tall);
    if (id == 7) return pane(q);
    return Skin(vec3(1.0), vec3(0.0), vec2(0.0), 0.0);
  }
  Skin skinAt(ivec2 ids, float m, vec2 q, vec4 cell, vec3 p, float tall) {
    if (ids.x == ids.y || m < 0.001) return skin(ids.x, q, cell, p, tall);
    if (m > 0.999) return skin(ids.y, q, cell, p, tall);
    Skin a = skin(ids.x, q, cell, p, tall), b = skin(ids.y, q, cell, p, tall);
    return Skin(mix(a.tint, b.tint, m), mix(a.glow, b.glow, m), mix(a.slope, b.slope, m), mix(a.frost, b.frost, m));
  }
`
