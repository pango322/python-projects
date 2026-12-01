// Solar flares for the Aura star, all procedurally generated.
// A flare works like a fire hose: a nozzle on the surface fires a continuous stream of plasma. The launch speed starts
// moderate, builds to a peak, then winds down (slower and sparser) until the hose stops. Every bit of plasma (a "parcel") then flies on its own under the star's
// gravity plus a sideways magnetic bending. Early parcels are already falling while newer, faster ones are still
// rising, so the line joining them in firing order forms a ring anchored at the nozzle that grows outward. As the
// hose winds down, the last slow material arcs low near the nozzle; then the ring detaches and collapses as it rains down. Where plasma lands, the surface glows.
// Kinds (mixed by FLARE_CFG.mix):
//   ring   – the classic growing loop that lands somewhere else on the surface
//   surge  – fired almost straight up with little bending: a column that rises and falls back on itself
//   erupt  – the hose peaks above escape speed: the ring stretches away from the star and breaks off
// Physics runs in star radii (R = 1) so it looks the same at any size; drawing converts to pixels.
// Strands are drawn on the GPU as glowing braided ribbons with additive blending.
import { compile } from './gl.js';

export const FLARE_CFG = {
  flaresPerSec: 0.55,        // new flares per second while the star is toggled on
  maxFlares: 6,              // most flares at once
  mix: { ring: 0.8, surge: 0.17, erupt: 0.03 },   // how often each kind appears (erupt 0.03 ≈ one very long flare a minute)
  gravity: 5,                // the star's pull at its surface, in star radii per s² (lower = slower, more graceful)
  hoseTime: [2.4, 4.0],      // seconds the hose keeps firing (building up, then winding down)
  startSpeed: 0.6,           // launch speed when the hose opens, as a fraction of its peak
  // each flare picks its own values from these ranges, so no two grow and fade the same way
  ramp: [0.85, 1.25],        // how the hose builds up (1 = steadily, higher = slow start then a fast build-up)
  peakAt: [0.58, 0.7],       // when the hose is strongest, as a fraction of its firing time
  endSpeed: [0.32, 0.42],    // launch speed just before it stops, as a fraction of its peak
  windDown: [0.9, 1.3],      // how it winds down (1 = steadily, higher = holds strength longer then drops faster)
  endRate: 0.3,              // firing rate just before it stops, as a fraction of the full rate
  pulse: 0.06,               // gentle irregular surging of the launch speed while firing (0.06 = ±6 %)
  ratePulse: 0.15,           // irregular variation of the firing rate (0.15 = ±15 %)
  peak: { ring: [0.7, 0.735], surge: [0.6, 0.69], erupt: [1.02, 1.15] },   // peak launch speed, × escape speed (rings grow from ~0.2 to ~0.8 radius)
  curl: { ring: [0.45, 0.55], surge: [0, 0.1], erupt: [0.1, 0.3] },       // magnetic bending, 1 / star radii; rings bend back over their launch direction
  tilt: { ring: [0.6, 0.75], surge: [0, 0.15], erupt: [0, 0.4] },        // how far from straight up the nozzle points, in radians (rings land 0.4–0.9 rad away)
  sweep: 0.05,               // how much the nozzle sways while firing, in radians
  rate: 70,                  // plasma parcels fired per second
  width: [0.1, 0.18],        // strand thickness, in star radii
  filaments: 3,              // braided threads per strand
  wobble: 0.03,              // how much strands sway, in star radii
  landGlow: 0.8,             // seconds a landing spot keeps glowing
  light: 0.12,               // how much strands light up the page around them
};
const C = FLARE_CFG;
const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
const pick = mix => { let x = Math.random() * Object.values(mix).reduce((a, b) => a + b, 0); for (const [k, w] of Object.entries(mix)) if ((x -= w) <= 0) return k; return 'ring'; };

const VERT = `attribute vec2 aPos; attribute vec2 aUV; attribute vec2 aInfo;
uniform vec2 uRes; uniform float uDpr, uHalf;
varying vec2 vUV; varying float vAlpha, vTemp;
void main(){
  gl_Position = vec4(aPos * uDpr / (uRes * .5), 0., 1.);
  vUV = aUV; vTemp = aInfo.y;
  vAlpha = aInfo.x * (1. - smoothstep(.7, 1., max(abs(aPos.x), abs(aPos.y)) / uHalf));   // fade before the canvas edge
}`;
const FRAG = `precision highp float;
varying vec2 vUV; varying float vAlpha, vTemp;
uniform float uTime, uLight;
float h(float n){ return fract(sin(n) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h(i), h(i + 1.), f); }
void main(){
  float x = vUV.x * 5.;                                                                     // across the ribbon, in core widths
  float flow = .5 + .45 * n1(vUV.y * .09 - uTime * 2.2) + .3 * n1(vUV.y * .35 - uTime * 4.1);   // plasma flowing along the strand
  float core = exp(-x * x * 1.6) * flow, glow = exp(-x * x * .12) * uLight;
  float a = (core + glow) * vAlpha;
  if (a < .002) discard;
  vec3 c = mix(vec3(.85, .16, .03), vec3(1., .58, .14), smoothstep(0., .55, vTemp));        // cool red -> orange
  c = mix(c, vec3(1., .95, .8), smoothstep(.55, 1., vTemp * core));                         // -> white-hot core
  gl_FragColor = vec4(c * a, a);
}`;

export class Flares {
  constructor(gl) {
    this.gl = gl;
    this.prog = compile(gl, VERT, FRAG, ['aPos', 'aUV', 'aInfo']);
    this.buf = gl.createBuffer();
    this.data = new Float32Array(6 * 90000);   // x, y, u, v, alpha, temperature per vertex
    this.flares = []; this.glows = []; this.time = 0; this.acc = 0;
  }

  open() {
    const type = pick(C.mix), a = rnd(0, TAU), side = Math.random() < 0.5 ? -1 : 1;
    const curl = rnd(...C.curl[type]) * (type === 'ring' ? -side : (Math.random() < 0.5 ? -1 : 1));   // rings: the field bends the stream back over, forming the loop
    this.flares.push({ type, a, curl,
      dir: a + side * rnd(...C.tilt[type]),
      peak: rnd(...C.peak[type]) * Math.sqrt(2 * C.gravity), T: rnd(...C.hoseTime),
      ramp: rnd(...C.ramp), peakAt: rnd(...C.peakAt), endSpeed: rnd(...C.endSpeed), windDown: rnd(...C.windDown), pulseHz: rnd(0.6, 1.4),
      age: 0, acc: 0, parcels: [], phase: rnd(0, TAU), width: rnd(...C.width), seed: rnd(0, 100) });
  }

  // fire parcels from the nozzle: building up to a peak, then slowing down (fewer, slower parcels) until it stops
  fire(f, dt) {
    if (f.age > f.T) return;
    const u = f.age / f.T, up = f.peakAt, down = Math.max(0, (u - up) / (1 - up));
    const wave = x => (Math.sin(x) + 0.5 * Math.sin(2.3 * x + 1.7)) / 1.5;   // smooth, irregular -1..1
    const surge = 1 + C.pulse * wave(f.age * f.pulseHz * TAU + f.seed);
    const strength = (u < up ? C.startSpeed + (1 - C.startSpeed) * Math.pow(u / up, f.ramp) : 1 - (1 - f.endSpeed) * Math.pow(down, f.windDown)) * surge;
    f.acc += dt * C.rate * (1 - (1 - C.endRate) * down) * (1 + C.ratePulse * wave(f.age * 1.7 + f.seed * 3));
    while (f.acc >= 1) {
      f.acc--;
      const speed = f.peak * strength;
      const dir = f.dir + Math.sin(f.age * 2.3 + f.phase) * C.sweep + rnd(-0.015, 0.015);
      f.parcels.push({ x: Math.cos(f.a), y: Math.sin(f.a), vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, t: this.time, alive: true });
    }
  }

  // one small physics step for every flying parcel of a flare
  step(f, dt) {
    for (const p of f.parcels) {
      if (!p.alive) continue;
      const r = Math.hypot(p.x, p.y), g = C.gravity / (r * r), sp = Math.hypot(p.vx, p.vy);
      const ax = -g * p.x / r - f.curl * sp * p.vy, ay = -g * p.y / r + f.curl * sp * p.vx;   // gravity + sideways magnetic bending
      p.vx = (p.vx + ax * dt) * (1 - 0.1 * dt); p.vy = (p.vy + ay * dt) * (1 - 0.1 * dt);
      p.x += p.vx * dt; p.y += p.vy * dt;
      const rr = Math.hypot(p.x, p.y);
      if (rr <= 1 && this.time - p.t > 0.05) { p.alive = false; p.landed = true; p.x /= rr; p.y /= rr; this.glows.push({ a: Math.atan2(p.y, p.x), s: 1 }); }   // landed: pinned to the surface, which glows there
      else if (rr > 4.8) p.alive = false;                                                                                  // escaped
    }
  }

  update(dt, on) {
    if (on) { this.acc += dt * C.flaresPerSec; while (this.acc >= 1) { this.acc--; if (this.flares.length < C.maxFlares) this.open(); } }
    const n = Math.ceil(dt * 240), h = dt / n;   // fixed small sub-steps keep the arcs smooth
    for (let i = 0; i < n; i++) {
      this.time += h;
      for (const f of this.flares) { f.age += h; this.fire(f, h); this.step(f, h); }
    }
    // landed parcels stay in the list (as gaps) until the whole flare is gone, so a strand that splits stays split
    this.flares = this.flares.filter(f => f.age < f.T || f.parcels.some(p => p.alive));
    for (const g of this.glows) g.s -= dt / C.landGlow;
    this.glows = this.glows.filter(g => g.s > 0);
  }

  // where plasma leaves or lands on the surface, so the star shader can brighten those spots: [angle, strength] × 16
  footpoints(out) {
    out.fill(0); const spots = [];
    for (const f of this.flares) if (f.age < f.T) spots.push([f.a, 1]);   // the nozzle while it fires
    // landing spots: merge nearby ones so a stream of landings reads as one glowing patch
    for (const g of this.glows) { const near = spots.find(s => Math.abs(Math.atan2(Math.sin(s[0] - g.a), Math.cos(s[0] - g.a))) < 0.06); if (near) near[1] = Math.min(1.4, near[1] + g.s * 0.15); else spots.push([g.a, g.s * 0.6]); }
    spots.sort((a, b) => b[1] - a[1]).slice(0, 16).forEach((s, i) => { out[i * 2] = s[0]; out[i * 2 + 1] = s[1]; });
    return out;
  }

  draw(res, dpr, half, R) {
    const gl = this.gl, d = this.data, max = d.length / 6;
    let n = 0;
    const vert = (x, y, u, v, a, t) => { if (n < max) { d.set([x, y, u, v, a, t], n * 6); n++; } };
    for (const f of this.flares) {
      // the strand is every run of consecutive flying parcels, in firing order (oldest first); where the parcel just
      // before or after a run has landed, the run ends on that landing spot, so strands always stay rooted in the surface
      const P = f.parcels, runs = []; let run = [];
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if (p.alive) { if (!run.length && i > 0 && P[i - 1].landed) run.push(P[i - 1]); run.push(p); }
        else if (run.length) { if (p.landed) run.push(p); if (run.length > 1) runs.push(run); run = []; }
      }
      if (run.length > 1) runs.push(run);
      for (const pr of runs) this.ribbon(f, pr, R, vert);
    }
    if (!n || !this.prog) return;
    const u = this.prog.u;
    gl.useProgram(this.prog.program);
    gl.uniform2f(u.uRes, res[0], res[1]); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uHalf, half); gl.uniform1f(u.uTime, this.time); gl.uniform1f(u.uLight, C.light);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, n * 6), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 24, 16);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);   // additive: overlapping plasma glows brighter
    gl.drawArrays(gl.TRIANGLES, 0, n);
    gl.disable(gl.BLEND); gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
  }

  // a glowing braided ribbon through a run of parcels
  ribbon(f, run, R, vert) {
    const raw = run.map((p, i) => {
      const along = i / (run.length - 1), r = Math.hypot(p.x, p.y), sway = Math.sin(along * 7 + this.time * 1.3 + f.phase) * C.wobble * Math.sin(Math.PI * along);
      return [(p.x - p.y / r * sway) * R, (p.y + p.x / r * sway) * R, Math.max(0.15, 1 - (this.time - p.t) / 1.6)];
    });
    // parcels bunch up where the hose fires slowly; resample at even spacing and smooth, so the ribbon never kinks into spikes
    const pts = [raw[0]], step = 1.5;
    let carry = 0;
    for (let i = 1; i < raw.length; i++) {
      const a = raw[i - 1], b = raw[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = step - carry; d <= seg; d += step) { const t = d / seg; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
      carry = (carry + seg) % step;
    }
    pts.push(raw[raw.length - 1]);
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < pts.length - 1; i++) for (let c = 0; c < 2; c++) pts[i][c] = (pts[i - 1][c] + 2 * pts[i][c] + pts[i + 1][c]) / 4;
    const m = pts.length;
    if (m < 3) return;
    const len = [0]; for (let i = 1; i < m; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const norm = pts.map((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.min(m - 1, i + 2)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
    // how tightly the strand bends at each point: the ribbon may not be wider than that, or its edges fan out into spikes
    const bend = pts.map((p, i) => { const a = norm[Math.max(0, i - 2)], b = norm[Math.min(m - 1, i + 2)], turn = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))), ds = len[Math.min(m - 1, i + 2)] - len[Math.max(0, i - 2)];
      return turn > 1e-3 ? ds / turn : Infinity; });
    const F = C.filaments, alpha = 0.8 / F * 1.6;
    for (let k = 0; k < F; k++) {
      const lane = F > 1 ? (k / (F - 1) - 0.5) * 1.1 : 0;
      const side = i => {
        const ends = Math.min(1, len[i] / (0.4 * R), (len[m - 1] - len[i]) / (0.4 * R)), w = f.width * R * (0.05 + 0.95 * Math.sqrt(Math.max(0, ends)));   // tapers almost to a point at both ends (no flat, boxy ends)
        const braid = lane * Math.cos(len[i] * 0.07 + this.time * 1.6 + k * 2.1 + f.seed) * w * 0.9;
        return [pts[i][0] + norm[i][0] * braid, pts[i][1] + norm[i][1] * braid, Math.min(w * 0.55 * 5, bend[i] * 0.9)];   // ribbon is 5 core widths wide (core + glow), capped at tight bends
      };
      let prev = side(0);
      for (let i = 1; i < m; i++) {
        const cur = side(i), t0 = pts[i - 1][2], t1 = pts[i][2];
        if (norm[i - 1][0] * norm[i][0] + norm[i - 1][1] * norm[i][1] < 0.2) { prev = cur; continue; }   // hairpin fold: don't join across it (the piece would twist into a streak)
        const A = [prev[0] + norm[i - 1][0] * prev[2], prev[1] + norm[i - 1][1] * prev[2]], B = [prev[0] - norm[i - 1][0] * prev[2], prev[1] - norm[i - 1][1] * prev[2]];
        const Cc = [cur[0] + norm[i][0] * cur[2], cur[1] + norm[i][1] * cur[2]], D = [cur[0] - norm[i][0] * cur[2], cur[1] - norm[i][1] * cur[2]];
        vert(A[0], A[1], 1, len[i - 1], alpha, t0); vert(B[0], B[1], -1, len[i - 1], alpha, t0); vert(Cc[0], Cc[1], 1, len[i], alpha, t1);
        vert(B[0], B[1], -1, len[i - 1], alpha, t0); vert(D[0], D[1], -1, len[i], alpha, t1); vert(Cc[0], Cc[1], 1, len[i], alpha, t1);
        prev = cur;
      }
    }
  }
}
