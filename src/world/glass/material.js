import * as THREE from 'three'
import { studioGlsl } from '../studio.js'
import { cellGlsl, formsGlsl } from './forms.js'
import { skinGlsl } from './skin.js'

const shape = /* glsl */ `
  attribute vec2 aCell; attribute vec4 aGrid;
  varying vec3 vPos, vNormal2, vMx, vMy, vNx, vNy;
  varying vec4 vPlan; // position on the sheet, laid flat: along (whole sheet), across (own row), height; w: open columns
  varying vec4 vSize; // half length, half depth, thickness, edge radius
  varying vec4 vCut;  // outer corner, cell corner, open rows, how far the morph has come here
  varying vec3 vField; // along -1..1, across the whole sheet -1..1, 1 on the inner side of a closed seam
  flat varying vec4 vCell; // middle and half length of the cell, column, row
  ${formsGlsl}
  float inset(float r, float d) { return d < r ? r - sqrt(max(r * r - (r - d) * (r - d), 0.0)) : 0.0; }
  float opened(float a, float b, float m) { return a == b ? a : b > a ? ease(0.0, 0.5, m) : 1.0 - ease(0.5, 1.0, m); }
  vec3 place() {
    float t = aGrid.y, part = aGrid.z, angle = aGrid.w, col = aCell.x, row = aCell.y;
    float s = ((col + aGrid.x * 0.5 + 0.5) / COLS) * 2.0 - 1.0;
    float m = wave(s), late = ease(0.35, 1.0, m), move = 4.0 * late * (1.0 - late);
    vec4 plan = mix(uPlan[0], uPlan[1], late), cut = mix(uCut[0], uCut[1], ease(0.0, 0.5, m));
    plan.z = mix(thickness(uForm.x, uPlan[0].z, aCell, 1.0 - uMorph), thickness(uForm.y, uPlan[1].z, aCell, uMorph), late);
    vec2 open = vec2(opened(uOpen[0].y, uOpen[1].y, m), opened(uOpen[0].x, uOpen[1].x, m)); // columns, rows
    vec2 seam = smoothstep(vec2(0.0), vec2(0.25), open);
    planY = plan.y;
    plan.y *= 1.0 - 0.10 * open.y * move;
    float r = min(plan.w, plan.z * 0.5);
    bool left = col < 0.5, right = col > COLS - 1.5, first = row < 0.5, last = row > ROWS - 1.5;
    float hx = plan.x / COLS, cx = (col - (COLS - 1.0) * 0.5) * 2.0 * hx;
    float slit = (mix(uCut[0].w, uCut[1].w, late) + 0.01 * move) * open.x;
    hx -= slit;
    vec4 rim = vec4(left ? r + slit : r * seam.x, right ? r + slit : r * seam.x, first ? r : r * seam.y, last ? r : r * seam.y);
    float x = mix(cx - hx + rim.x, cx + hx - rim.y, aGrid.x * 0.5 + 0.5), low = -plan.y + rim.z, high = plan.y - rim.w;
    float along = t * 0.5 + 0.5;
    if (cut.y > r && open.y > 0.0) {
      // Spend three of the lines on each rounded corner of a slab.
      float even = acos(-t) / PI, side = min(even, 1.0 - even), arcEnd = (cut.y - r) / (high - low);
      float near = side < 0.3 ? arcEnd * (1.0 - cos(side / 0.3 * PI * 0.5)) : mix(arcEnd, 0.5, (side - 0.3) / 0.2);
      along = mix(along, even < 0.5 ? near : 1.0 - near, open.y);
    }
    float y = mix(low, high, along);
    float whole = plan.y * ROWS, y0 = (row - (ROWS - 1.0) * 0.5) * plan.y * 2.0;
    float dWhole = max(whole - r - abs(y0 + y), 0.0), dOwn = mix(dWhole, max(min(y - low, high - y), 0.0), seam.y);
    float cWhole = max(min(cut.x * (s > 0.0 ? 0.55 : 1.0), whole * 0.98) - r, 0.0) * (1.0 - ease(0.5, 1.0, max(open.x, open.y))), cOwn = max(cut.y - r, 0.0);
    float iWhole = inset(cWhole, dWhole), iOwn = inset(cOwn, dOwn);
    float corner = iWhole > iOwn ? cWhole : cOwn, d = iWhole > iOwn ? dWhole : dOwn;
    float up = iWhole > iOwn ? sign(y0 + y) : sign(t);
    x *= 1.0 - max(iWhole, iOwn * (1.0 - seam.x)) / (plan.x - r);
    x = cx + (x - cx) * (1.0 - iOwn * seam.x / (hx - r));
    vec2 n = vec2(0.0);
    if (part > 1.5) n = vec2(0.0, sign(t));
    else if (part > 0.5) {
      float k = corner > 0.0 ? clamp((corner - d) / corner, 0.0, 1.0) : 0.0;
      n = vec2(aGrid.x * sqrt(1.0 - k * k), up * k);
    }
    bool innerX = part > 0.5 && part < 1.5 && (aGrid.x < 0.0 ? !left : !right);
    bool innerY = part > 1.5 && (t < 0.0 ? !first : !last);
    vec2 p = vec2(x, y) + n * cos(angle) * r * (innerX ? seam.x : innerY ? seam.y : 1.0);
    float h = sign(angle) * (plan.z * 0.5 - r) + sin(angle) * r;
    vec3 flatNormal = part < 0.5 ? vec3(0.0, 0.0, sign(angle)) : vec3(n * cos(angle), sin(angle));

    // The sheet around this point, by finite differences: position, both tangents, and how the normal turns along each.
    float e = 0.014, k = 1.0 / plan.x, joined = ease(0.1, 0.9, m);
    // Rows that stay joined keep the pitch of the sheet at this point; rows that part or meet go from one form's pitch to the other's.
    bvec2 apart = greaterThan(vec2(uOpen[0].x, uOpen[1].x), vec2(0.5));
    float gap = mix(apart.x ? uCut[0].z : 2.0 * uPlan[0].y, apart.y ? uCut[1].z : 2.0 * uPlan[1].y, any(apart) ? joined : late);
    gap *= 1.0 + 0.25 * open.y * move;
    float rowAt = (row - (ROWS - 1.0) * 0.5) * gap;
    vec3 g[9];
    // The arrival is seven blades. The first is this whole sheet, and becomes the leaf; the others are the columns of a second one.
    float cutOut = uForm.x == 0 || uForm.x == 8 ? 1.0 - ease(0.0, 0.85, m) : uForm.y == 0 ? ease(0.15, 1.0, m) : 0.0;
    bool several = uForm.x == 8;
    for (int i = 0; i < 3; i++) {
      float si = (p.x + (float(i) - 1.0) * e) * k;
      Pose pose = blend(si, aCell);
      for (int j = 0; j < 3; j++) {
        float yi = p.y + (float(j) - 1.0) * e;
        g[i * 3 + j] = surface(pose, si, rowAt, yi, whole);
        float along = several ? (si * 0.5 + 0.5) * COLS * 2.0 - col * 2.0 - 1.0 : si;
        if (cutOut > 0.0) g[i * 3 + j] = mix(g[i * 3 + j], blade(several ? int(col) : 0, along, (rowAt + yi) / 0.45), cutOut);
      }
    }
    vec3 mx = (g[7] - g[1]) / (2.0 * e), my = (g[5] - g[3]) / (2.0 * e);
    vec3 mxx = (g[7] - 2.0 * g[4] + g[1]) / (e * e), myy = (g[5] - 2.0 * g[4] + g[3]) / (e * e), mxy = (g[8] - g[6] - g[2] + g[0]) / (4.0 * e * e);
    vec3 area = cross(mx, my), n0 = normalize(area);
    vec3 ax = (cross(mxx, my) + cross(mx, mxy)) / length(area), ay = (cross(mxy, my) + cross(mx, myy)) / length(area);
    vNx = ax - n0 * dot(ax, n0);
    vNy = ay - n0 * dot(ay, n0);
    vMx = mx; vMy = my;
    vPos = g[4] + n0 * h;
    float det = dot(area, n0);
    vNormal2 = normalize(cross(my, n0) / det * flatNormal.x + cross(n0, mx) / det * flatNormal.y + n0 * flatNormal.z);
    vPlan = vec4(p, h, seam.x);
    vSize = vec4(plan.xyz, r);
    vCut = vec4(cWhole > 0.0 ? cWhole + r : r, max(cut.y, r), seam.y, ease(0.2, 1.0, m));
    float cutting = mix(float(uForm.x == 5), float(uForm.y == 5), vCut.w);
    if (cutting > 0.0) {
      mat3 frame;
      float up;
      vec3 at = crystal(int(col), vec2((p.x - cx) * COLS / plan.x, (y0 + p.y) / whole), angle, frame, up);
      vPos = mix(vPos, at, cutting);
      vMx = mix(mx, frame[0], cutting); vMy = mix(my, frame[1], cutting);
      vNx *= 1.0 - cutting; vNy *= 1.0 - cutting;
      vPlan.z = mix(h, (up - 0.5) * plan.z, cutting);
    }
    vField = vec3(p.x * k, (y0 + p.y) / whole, innerX ? 1.0 - seam.x : innerY ? 1.0 - seam.y : 0.0);
    vCell = vec4(cx, hx, aCell);
    return vPos;
  }
`

const vertex = `${shape} void main() { gl_Position = projectionMatrix * viewMatrix * vec4(place(), 1.0); }`

const peel = /* glsl */ `
  uniform sampler2D uFront; uniform float uPeel, uCentre;
  float relative() { return distance(cameraPosition, vPos) - uCentre; }
  void cut() {
    if (vField.z > 0.99) discard;
    if (uPeel > 0.5 && relative() < texelFetch(uFront, ivec2(gl_FragCoord.xy), 0).r + 0.012 + min(fwidth(vPos.x) + fwidth(vPos.z), 0.03)) discard;
  }
`
const varyings = /* glsl */ `
  varying vec3 vPos, vNormal2, vMx, vMy, vNx, vNy, vField;
  varying vec4 vPlan, vSize, vCut;
  flat varying vec4 vCell;
`

const fragment = /* glsl */ `
  ${varyings}
  ${peel}
  ${studioGlsl}
  ${cellGlsl}
  uniform sampler2D uBehind; uniform mat4 uViewProjection; uniform float uTime, uHover, uEffort;
  uniform sampler2D uShot; uniform vec2 uShotSize;
  uniform sampler2D uNames;
  uniform vec4 uLook[2]; uniform ivec2 uForm;
  ${skinGlsl}
  const float IOR = 1.5;

  float fresnel(float c, float eta) {
    float g = eta * eta - 1.0 + c * c;
    if (g <= 0.0) return 1.0;
    g = sqrt(g);
    float a = (g - c) / (g + c), b = (c * (g + c) - 1.0) / (c * (g - c) + 1.0);
    return 0.5 * a * a * (1.0 + b * b);
  }
  float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  // Distance to the outline of the cell, laid flat. A cell reaches past a closed seam, so rays cross it unhindered.
  float outline(vec2 p) {
    float y0 = (vCell.w - (ROWS - 1.0) * 0.5) * vSize.y * 2.0, split = vPlan.w;
    float whole = box(vec2(p.x, y0 + p.y), vec2(vSize.x, vSize.y * ROWS), vCut.x);
    vec2 own = vec2(mix(vSize.x, vCell.y, split), vSize.y + 0.25 * (1.0 - vCut.z));
    return max(whole, box(vec2(p.x - vCell.x * split, p.y), own, vCut.y));
  }
  float solid(vec3 p) {
    vec2 w = vec2(outline(p.xy), abs(p.z) - vSize.z * 0.5) + vSize.w;
    return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - vSize.w;
  }
  vec3 solidNormal(vec3 p) {
    float e = 0.002;
    vec2 w = vec2(outline(p.xy), abs(p.z) - vSize.z * 0.5) + vSize.w;
    if (w.x <= 0.0 && w.y >= w.x) return vec3(0.0, 0.0, sign(p.z));
    vec2 g = normalize(vec2(outline(p.xy + vec2(e, 0.0)) - outline(p.xy - vec2(e, 0.0)), outline(p.xy + vec2(0.0, e)) - outline(p.xy - vec2(0.0, e))) + 1e-6);
    vec2 k = w.y <= 0.0 && w.x > w.y ? vec2(1.0, 0.0) : normalize(max(w, 0.0) + 1e-6);
    return vec3(g * k.x, sign(p.z) * k.y);
  }

  // Thin film limited to lilac and pale orange: x lilac, y orange. It slides over the glass as the view turns.
  vec2 film(vec2 p, vec3 n, float facing) {
    p += vec2(0.10 * n.x + 0.05 * sin(uTime * 0.21), 0.16 * (1.0 - facing) + 0.05 * sin(uTime * 0.17 + 1.0));
    p.y += 0.16 * sin(p.x * 3.2 + 0.6);
    float lilac = blob(p, vec2(0.22, 0.34), vec2(0.34, 0.46)) + 0.85 * blob(p, vec2(0.76, -0.38), vec2(0.33, 0.62))
      + 0.95 * blob(p, vec2(-0.26, 0.20), vec2(0.25, 0.95)) + 0.40 * blob(p, vec2(-0.60, 0.0), vec2(0.24, 0.5));
    float amber = 1.35 * blob(p, vec2(0.40, -0.40), vec2(0.30, 0.62)) + 1.2 * blob(p, vec2(0.74, 0.72), vec2(0.46, 0.60)) + 0.5 * blob(p, vec2(-0.50, -0.7), vec2(0.22, 0.4));
    return min(vec2(lilac, amber), 1.0);
  }
  vec3 filmTint(vec2 f) {
    vec3 c = mix(vec3(1.0), vec3(0.40, 0.25, 0.92), f.x * 0.95);
    return c * mix(vec3(1.0), vec3(1.42, 0.62, 0.28), f.y * 0.95);
  }

  // Raw stone: flat facets, each with its own small tilt.
  vec3 shard(vec3 p) {
    vec3 a = vec3(hash(vec2(floor(dot(p, vec3(7.1, 3.2, 2.4))), 3.0)), hash(vec2(floor(dot(p, vec3(-4.3, 5.2, 6.1))), 7.0)), hash(vec2(floor(dot(p, vec3(3.0, -5.6, 8.3)) + 0.4), 11.0)));
    return a * 2.0 - 1.0;
  }

  vec3 shade(vec3 pos, vec3 normal, vec3 plan, float bend) {
    vec3 rd = normalize(pos - cameraPosition);
    vec3 n = normalize(normal);
    float facing = dot(-rd, n);
    if (facing < 0.0) { n = normalize(n - rd * (dot(n, rd) + 0.004)); facing = max(dot(-rd, n), 0.004); }
    vec4 look = mix(uLook[0], uLook[1], vCut.w);
    vec3 mx = vMx, my = vMy, n0 = normalize(cross(mx, my));

    float s = vField.x + (plan.x - vPlan.x) / vSize.x, across = vField.y;
    // Frost: polished near the rim and in slow bands, satin in the body.
    float rim = -outline(plan.xy);
    float body = smoothstep(0.012, 0.16, rim);
    float bands = 0.5 + 0.5 * sin(s * 3.1 + across * 1.4 + 2.7);
    float y0 = (vCell.w - (ROWS - 1.0) * 0.5) * vSize.y * 2.0;
    Skin made = skinAt(uForm, vCut.w, vec2(s, (y0 + plan.y) / (vSize.y * ROWS)), vCell, plan, vSize.z);
    float frost = clamp(look.x * body * mix(0.80, 1.0, bands) + made.frost, 0.0, 1.0);
    vec2 hue = film(vec2(s, mix(across, plan.y / vSize.y, vCut.z)), n, facing) * look.y * mix(0.4, 1.0, body);
    vec3 tint = filmTint(hue) * made.tint;

    float det = dot(cross(mx, my), n0);
    vec3 dx = cross(my, n0) / det, dy = cross(n0, mx) / det;
    n = normalize(n - dx * made.slope.x - dy * made.slope.y + look.w * 0.42 * shard(vec3(plan.x, y0 + plan.y, plan.z)));
    facing = max(dot(-rd, n), 0.02);
    float f = fresnel(facing, IOR);
    vec3 mirror = studio(pos, reflect(rd, n), 0.03 + (0.40 * body * look.x + frost * 0.35) * smoothstep(0.0, 0.55, facing) + bend);
    vec3 sheen = 1.0 + hue.y * vec3(0.1, 0.0, 0.5) + hue.x * vec3(0.5, 0.2, -0.1);
    vec3 result = mirror * f * sheen;

    // Follow the ray inside the strand, laid flat, with the frame turning as the glass curves.
    vec3 d = refract(rd, n, 1.0 / IOR), p = plan, start = plan;
    float weight = 1.0 - f, travelled = 0.0;
    vec3 lamps = vec3(0.0);
    float thin = smoothstep(0.100, 0.055, vSize.z), onEdge = smoothstep(vSize.w * 1.1, vSize.w * 0.5, rim) * thin;
    float core = ridge(plan.z / vSize.z, -0.10, 0.17) * (0.45 + 0.55 * blob(vec2(s, 0.0), vec2(-0.30, 0.0), vec2(0.42, 1.0)));
    vec3 inside = vec3(0.0), at = pos;
    float plainGlass = mix(float(uForm.x == 6 || uForm.x == 7), float(uForm.y == 6 || uForm.y == 7), vCut.w);
    // Three small lamps in the front of every slab: power, then disks that work whenever they have to.
    bool lit = look.z > 0.01 && plan.x < -0.3 * vSize.x;
    vec3 on = vec3(0.25 + 0.75 * uAwake[int(vCell.w)]);
    if (lit) for (int i = 1; i < 3; i++) {
      float id = vCell.w * 3.0 + float(i);
      on[i] = max(uAwake[int(vCell.w)], 0.0) * mix(0.12, 1.0, step(0.45, noise(vec2(uTime * 0.9, id * 7.7))) * step(0.4, hash(vec2(floor(uTime * 11.0), id))));
    }
    for (int bounce = 0; bounce < BOUNCES; bounce++) {
      if (uPeel > 0.5 && bounce > 1) break; // seen through other glass
      vec3 local = vec3(dot(d, dx), dot(d, dy), dot(d, normalize(n0 + vNx * (p.x - start.x) + vNy * (p.y - start.y))));
      float len = length(local), t = 0.004;
      float toFace = abs(local.z) > 1e-4 ? (sign(local.z) * vSize.z * 0.5 - p.z) / local.z : 1e3;
      if (toFace > 0.0 && toFace < 1e3 && outline(p.xy + local.xy * toFace) < -vSize.w) t = toFace;
      else for (int i = 0; i < STEPS; i++) {
        float gap = -solid(p + local * t);
        if (gap < 0.0004) break;
        t += max(gap, 0.0012) / len;
      }
      if (lit) {
        for (int i = 0; i < 3; i++) {
          vec3 lamp = vec3(-vSize.x * (0.86 - float(i) * 0.055), -vSize.y * 0.86, 0.0) - p;
          float gap = length(lamp - local * clamp(dot(lamp, local) / (len * len), 0.0, t));
          lamps += weight * on[i] * (0.9 * smoothstep(0.010, 0.006, gap) + 0.00022 / (gap * gap + 0.0006)) * (i == 0 ? vec3(0.22, 1.0, 0.42) : vec3(1.0, 0.50, 0.14));
        }
      }
      p += local * t;
      travelled += t;
      at += d * t;
      vec3 e = solidNormal(p);
      if (look.w > 0.01) e = normalize(e + look.w * 0.30 * shard(vec3(p.x, y0 + p.y, p.z) * 1.3 + 5.0));
      vec3 frame = normalize(n0 + vNx * (p.x - start.x) + vNy * (p.y - start.y));
      vec3 out3 = normalize(dx * e.x + dy * e.y + frame * e.z);
      float c = dot(d, out3);
      if (c < 0.02) { out3 = normalize(out3 - d * (c - 0.02)); c = 0.02; }
      vec3 leave = refract(d, -out3, IOR);
      vec3 absorb = exp(-travelled * vec3(0.62, 0.44, 0.36) * 0.45);
      float fe = 1.0;
      if (dot(leave, leave) > 0.5) {
        fe = fresnel(dot(leave, out3), IOR);
        // Straight ahead lie the layers behind this one, the name on the wall, and the room. The room is the costly part.
        float ahead = smoothstep(0.55, 0.85, dot(leave, rd)), open = 1.0;
        vec3 seen = vec3(0.0);
        if (ahead > 0.0) {
          vec4 q = uViewProjection * vec4(at + leave * 0.30, 1.0);
          vec2 screen = q.xy / q.w * 0.5 + 0.5;
          #ifdef LAYERS
            vec4 behind = textureLod(uBehind, screen, frost * 4.0);
            open = 1.0 - behind.a * ahead;
            seen = behind.rgb * (1.0 - open);
          #endif
        }
        if (open > 0.01) {
          vec3 room = studio(at, leave, clamp(frost * 0.55 + bend + 0.16 * (1.0 - abs(e.z)) + mix(0.24, 0.20, smoothstep(0.05, 0.1, vSize.z)) * float(bounce), 0.0, 1.0));
          // Clear flat glass shows the room as the camera sees it, without its lamps and flags.
          if (plainGlass * ahead > 0.0) room = mix(room, backdrop(at, leave), ahead * plainGlass);
          seen += open * room;
        }
        inside += weight * (1.0 - fe) * absorb * seen;
      }
      weight *= fe;
      if (bounce == 1 && thin > 0.0) {
        // A thin sheet guides the rest along its inside. Seen on edge it is a bright line with a black core.
        inside += weight * thin * mix(0.55 * irradiance(d), vec3(0.98 - 0.95 * core), onEdge);
        weight *= 1.0 - thin;
      }
      if (weight < 0.015) break;
      d = reflect(d, -out3);
    }
    inside += weight * 0.55 * irradiance(d);
    inside *= 1.0 - 0.72 * core * onEdge;

    // Satin glass passes on the light that falls on both of its sides.
    vec3 matt = 0.34 * irradiance(-n) + 0.72 * irradiance(n);
    float satin = frost * 0.86 * smoothstep(0.05, 0.45, facing);
    result += mix(inside, matt * (1.0 - f), satin) * tint;
    // Where the sheet turns away from the eye it shows the black flags.
    result *= 1.0 - 0.80 * look.x * body * ridge(facing, 0.17, 0.13);
    result += lamps * look.z * 1.7 + made.glow;
    return max(result, 0.0) * (1.0 + 0.05 * uHover);
  }

  // The name of a service, on the front edge of its slab.
  float engraved() {
    vec2 at = vec2((vPlan.x / vSize.x + 0.66) / 1.6, vPlan.z / vSize.z + 0.5);
    if (vPlan.y > -vSize.y * 0.96 || at.x < 0.0 || at.x > 1.0) return 0.0;
    return texture2D(uNames, vec2(at.x, (vCell.w + clamp(at.y, 0.02, 0.98)) / ROWS)).a;
  }

  // Rims are only a few pixels wide and bend light strongly, so they are shaded several times per pixel.
  void main() {
    cut();
    vec3 px = dFdx(vPos), py = dFdy(vPos), normal = normalize(vNormal2), nx = dFdx(vNormal2), ny = dFdy(vNormal2);
    // The sides of a crystal are flat, so their normal is that of the triangle on the screen.
    float cutting = mix(float(uForm.x == 5), float(uForm.y == 5), vCut.w);
    if (cutting > 0.0) { normal = normalize(mix(normal, normalize(cross(px, py)), cutting)); nx *= 1.0 - cutting; ny *= 1.0 - cutting; }
    vec3 lx = dFdx(vPlan.xyz), ly = dFdy(vPlan.xyz);
    float bend = clamp((length(nx) + length(ny)) * 0.5, 0.0, 0.5);
    float turn = 6.2832 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
    vec3 c = vec3(0.0);
    if (-outline(vPlan.xy) < min(vSize.z, 0.12) * mix(1.3, 1.6, vCut.z)) {
      // Layers behind the front one are seen through glass, so two samples are enough. A clear face needs fewer than a rim.
      int most = int(ceil(float(RIM_SAMPLES) * uEffort)), count = uPeel > 0.5 ? min(2, most) : -outline(vPlan.xy) < vSize.w * 1.5 ? most : (most + 1) / 2;
      for (int i = 0; i < count; i++) {
        float a = float(i) * 2.39996 + turn, r = 0.55 * sqrt((float(i) + 0.5) / float(count));
        vec2 o = r * vec2(cos(a), sin(a));
        vec3 one = shade(vPos + px * o.x + py * o.y, normal + nx * o.x + ny * o.y, vPlan.xyz + lx * o.x + ly * o.y, bend * 0.5);
        c += one / (1.0 + max(one.r, one.g));
      }
      c /= float(count);
      c /= max(1.0 - max(c.r, c.g), 0.05);
    } else c = shade(vPos, normal, vPlan.xyz, bend);
    float slab = mix(uLook[0].z, uLook[1].z, vCut.w);
    if (slab > 0.01) c += vec3(1.0, 0.95, 0.88) * engraved() * slab * (0.20 + 0.76 * max(uAwake[int(vCell.w)], 0.0));
    if (uShotOn > 0.0 && uPeel < 0.5 && vPlan.z > 0.0) {
      // The screenshot lies flat on the pane and skips the tone curve, so its colours stay its own.
      vec2 at = vec2(vPlan.x, vField.y * vSize.y * ROWS), edge = abs(at) - uShotSize, soft = fwidth(at);
      vec2 inside = smoothstep(soft * 0.5, -soft * 0.5, edge);
      vec3 shot = min(texture2D(uShot, at / uShotSize * 0.5 + 0.5, -0.7).rgb, 0.985);
      shot = min(shot, 0.72) - 0.28 * log(1.0 - max(shot - 0.72, 0.0) / 0.28);
      c = mix(c, shot, inside.x * inside.y * uShotOn);
    }
    gl_FragColor = vec4(encode(c), 1.0);
  }
`

const footprintVertex = /* glsl */ `
  ${shape}
  uniform vec2 uRig;
  void main() {
    vec3 at = place();
    at = vec3(uRig.x * at.x - uRig.y * at.z, at.y, uRig.y * at.x + uRig.x * at.z);
    at.xz += (at.y + 1.05) * vec2(0.11, 0.05);
    gl_Position = vec4(at.x / 2.6, at.z / 1.6, 0.0, 1.0);
  }
`
const footprintFragment = /* glsl */ `
  ${varyings}
  ${cellGlsl}
  uniform vec4 uLook[2]; uniform ivec2 uForm; uniform float uTime;
  ${skinGlsl}
  void main() {
    vec4 look = mix(uLook[0], uLook[1], vCut.w);
    float turned = abs(normalize(vNormal2).y);
    float warm = smoothstep(0.0, 0.75, vField.x), lilac = smoothstep(-0.65, -0.05, vField.x) * (1.0 - warm);
    vec3 light = (lilac * vec3(0.30, 0.16, 0.62) + warm * vec3(0.80, 0.34, 0.12)) * look.y;
    Skin made = skinAt(uForm, vCut.w, vField.xy, vCell, vPlan.xyz, vSize.z);
    float grey = min(made.tint.r, min(made.tint.g, made.tint.b));
    light += (made.tint - grey) * 0.9 + made.glow * 0.6;
    light *= 1.0 - 0.6 * mix(float(uForm.x == 5), float(uForm.y == 5), vCut.w); // the invitation stands on the light of the crystal
    gl_FragColor = vec4(light * 0.5, 0.5 + 0.2 * (1.0 - turned));
  }
`

const LEVELS = { high: [4, 12, 5], medium: [3, 10, 3], low: [2, 7, 2] }

export function createMaterials(uniforms, quality) {
  const [BOUNCES, STEPS, RIM_SAMPLES] = LEVELS[quality]
  const make = (options) => new THREE.ShaderMaterial({ uniforms, toneMapped: false, ...options })
  const defines = { BOUNCES, STEPS, RIM_SAMPLES }
  return {
    glass: make({ vertexShader: vertex, fragmentShader: fragment, defines: quality === 'low' ? defines : { ...defines, LAYERS: 1 } }),
    depth: make({ vertexShader: vertex, fragmentShader: `${varyings} ${peel} void main() { cut(); gl_FragColor = vec4(relative(), 0.0, 0.0, 1.0); }` }),
    footprint: make({ vertexShader: footprintVertex, fragmentShader: footprintFragment, side: THREE.DoubleSide, depthTest: false, depthWrite: false,
      transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
  }
}
