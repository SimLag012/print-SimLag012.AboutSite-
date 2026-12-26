// What the visitor does to the glass. The page sets goals with set(), update() moves the uniforms towards them.
import * as THREE from 'three'
import { COLS, ROWS } from './glass/forms.js'
import { leafPoint } from './glass/pick.js'
import { FIRES } from './glass/skin.js'
import { BURN, FLIGHT, FLIGHT_STAGES, LIGHT } from './pace.js'

const REACH = 2.3 // a fire of this radius covers the whole leaf from any point
const EMBER = [1.0, 0.36, 0.06], LAMP = [1.0, 0.74, 0.26], VONKET = [0.20, 0.72, 1.0]
const EMPTY = -1 / 3 // below asleep: not even the standby lamp
const clamp = (v) => Math.min(Math.max(v, 0), 1)
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x) }
const random = (a, b) => a + (b - a) * Math.random()

export function createPlay({ reducedMotion }) {
  const uniforms = {
    uFire: { value: Array.from({ length: FIRES }, () => new THREE.Vector3(0, 0, -1)) }, // where on the leaf, radius
    uHeat: { value: 0 }, uChar: { value: 0 }, uGrow: { value: 0 },
    uFull: { value: 0.5 }, uPlinth: { value: 0 },
    uSlide: { value: new Float32Array(ROWS) }, uAwake: { value: new Float32Array(ROWS) },
    uLit: { value: new Float32Array(ROWS * COLS) },
    uKnock: { value: new Float32Array(COLS) }, uCharge: { value: 0 },
    uAge: { value: 0 }, // seconds since the light left the crystal
    uAwoken: { value: 0 },
  }
  const goals = {
    afterfire: { fires: [], done: false, grow: 0 },
    metashape: { full: 0.5, person: null },
    homelab: { awake: [], planned: -1, open: -1 },
    'urban-analyzer': { lit: [] },
    stoneks: { charge: 0, light: false, places: [], place: 0, person: null, look: { turn: 0, tilt: 0 } },
  }
  // How far each mood of a room is on, in the order of MOODS in rooms.js.
  const moods = { afterfire: { ash: 0, dawn: 0, fire: 0 }, homelab: { awake: 0 }, 'urban-analyzer': { day: 0 }, stoneks: { light: 0, awake: 0 } }
  const speed = new Float32Array(COLS), point = new THREE.Vector3(), flights = []
  let hoverSlab = -1

  const towards = (now, goal, delta, rate) => (reducedMotion ? goal : now + (goal - now) * (1 - Math.exp(-delta * rate)))

  function burn(delta, sparks) {
    const { fires, done, grow } = goals.afterfire, { uFire, uHeat, uChar, uGrow } = uniforms
    let widest = -1
    uFire.value.forEach((fire, i) => {
      if (!fires[i]) return void (fire.z = -1)
      if (fire.z < 0) fire.set(fires[i].x, fires[i].y, 0)
      fire.z = done && reducedMotion ? REACH : Math.min(REACH, fire.z + delta * REACH / BURN)
      widest = Math.max(widest, fire.z)
    })
    const burning = widest >= 0 && widest < REACH
    uHeat.value = towards(uHeat.value, burning ? 1 : 0, delta, burning ? 5 : 1.6)
    uChar.value = towards(uChar.value, clamp(widest / REACH), delta, 4)
    uGrow.value = towards(uGrow.value, fires.length ? grow : 0, delta, 3)
    moods.afterfire = { ash: uChar.value, dawn: smooth(0.05, 0.6, uGrow.value), fire: uHeat.value }
    if (!burning || !sparks) return
    for (const { x, y, z } of uFire.value) {
      if (z < 0) continue
      for (let i = 0; i < 3; i++) {
        const angle = random(0, Math.PI * 2), s = x + Math.cos(angle) * z, across = y + Math.sin(angle) * z / 0.42
        if (s < -0.6 || s > 0.96 || Math.abs(across) > 1) continue
        leafPoint(s, across, point)
        sparks.add(point, [random(-0.05, 0.12), random(0.16, 0.5), random(0, 0.2)], random(0.7, 2.0), random(0.008, 0.02), EMBER)
      }
    }
  }

  // A light leaves the page, waits above the city while the report is read, then drops into its building.
  function fly(delta, sparks) {
    for (const flight of [...flights]) {
      flight.t += delta / FLIGHT
      const { t, from, to } = flight, { arrive, leave } = FLIGHT_STAGES
      if (t >= 1) {
        flights.splice(flights.indexOf(flight), 1)
        for (let i = 0; i < 26; i++) sparks.add(to, [random(-0.3, 0.3), random(0.1, 0.6), random(-0.3, 0.3)], random(0.4, 1.1), random(0.008, 0.018), LAMP)
        continue
      }
      const wait = smooth(0, arrive, t), drop = smooth(leave, 1, t)
      const turn = (t - arrive) * 14, x = 0.16 * Math.cos(turn), z = 0.16 * Math.sin(turn)
      point.set(from.x + (x - from.x) * wait, from.y + (0.86 - from.y) * wait + 0.25 * Math.sin(Math.PI * wait), from.z + (z - from.z) * wait)
      point.lerp(to, drop)
      sparks.add(point, [0, 0, 0], 0.09, 0.075, LAMP)
      for (let i = 0; i < 2; i++) sparks.add(point, [random(-0.05, 0.05), random(-0.08, 0.04), random(-0.05, 0.05)], random(0.3, 0.8), random(0.012, 0.03), LAMP)
    }
  }

  function shine(delta) {
    const { charge, light } = goals.stoneks, { uCharge, uAge, uAwoken } = uniforms
    uCharge.value = towards(uCharge.value, charge, delta, 2.2)
    if (light) uAge.value = reducedMotion ? LIGHT.awake : Math.min(LIGHT.awake, uAge.value + delta)
    uAwoken.value = smooth(LIGHT.wake - 0.6, LIGHT.awake, uAge.value)
    moods.stoneks = { light: smooth(0.2, LIGHT.split, uAge.value) * (1 - smooth(LIGHT.land, LIGHT.wake + 1, uAge.value)), awake: uAwoken.value }
  }

  return {
    uniforms,
    moods,
    // Who stands on the plinth, see body.js.
    person: () => goals.metashape.person,
    // Which pictures of the cave there are, and which one to show.
    cave: () => goals.stoneks,
    set(slug, next) { Object.assign(goals[slug], next) },
    fly(from, to) { if (!reducedMotion) flights.push({ t: 0, from: from.clone(), to: to.clone() }) },
    knock(col, from, sparks) {
      if (reducedMotion) return
      speed[col] -= 1.5
      for (let i = 0; i < 14; i++) sparks.add(from, [random(-0.5, 0.5), random(0, 0.7), random(0, 0.6)], random(0.2, 0.6), random(0.006, 0.013), VONKET)
    },
    hover(row) { hoverSlab = row },
    update(delta, sparks) {
      const { uFull, uSlide, uAwake, uLit, uKnock } = uniforms
      burn(delta, sparks)
      shine(delta)
      if (sparks) fly(delta, sparks)
      uFull.value = towards(uFull.value, goals.metashape.full, delta, 3.5)
      const { awake, planned, open } = goals.homelab
      let on = 0
      for (let r = 0; r < ROWS; r++) {
        uSlide.value[r] = towards(uSlide.value[r], r === open ? 1 : r === hoverSlab ? 0.22 : 0, delta, 6)
        uAwake.value[r] = towards(uAwake.value[r], r === planned ? EMPTY : awake.includes(r) ? 1 : 0, delta, 2.6)
        on += Math.max(uAwake.value[r], 0)
      }
      moods.homelab.awake = clamp(on / (ROWS - 1))
      const { lit } = goals['urban-analyzer']
      for (let i = 0; i < uLit.value.length; i++) uLit.value[i] = towards(uLit.value[i], lit.includes(i) ? 1 : 0, delta, 4)
      moods['urban-analyzer'].day = towards(moods['urban-analyzer'].day, clamp(lit.length / 4), delta, 1.2)
      for (let c = 0; c < COLS; c++) {
        for (let left = delta; left > 0; left -= 1 / 120) {
          const step = Math.min(left, 1 / 120)
          speed[c] = (speed[c] - uKnock.value[c] * 420 * step) * Math.exp(-9 * step)
          uKnock.value[c] += speed[c] * step
        }
      }
    },
  }
}
