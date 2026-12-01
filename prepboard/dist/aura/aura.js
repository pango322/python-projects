// Aura button: a living star drawn on the GPU (WebGL).
//   always: churning, slowly rotating surface plasma with a corona
//   hover:  the star grows a little and the screen dims
//   hover:  also sinks a little lower
//   always: throws out flares (see flares.js)
//   click:  switches the board to the solar theme (body.solar, styled in style.css) and back
// The whole element lives in this folder: aura.css (layout), aura.js (button + star), flares.js (flares), gl.js (helper).
// Tuning: STAR below, FLARE_CFG in flares.js.
import { compile } from './gl.js';
import { Flares } from './flares.js';

const STAR = {
  grow: 0.12,          // how much the star grows on hover (0.12 = 12 %)
  drop: 14,            // how far below the header's centre the star sits, px
  hoverDrop: 12,       // how much further it sinks on hover, px
  growTime: 0.6,       // seconds to grow / shrink
  dim: 0.45,           // how dark the screen gets on hover (0 = none, 1 = black)
  corona: 1.0,         // brightness of the halo around the star
  surfaceSpeed: 1.0,   // how fast the surface plasma churns
  footGlow: 0.6,       // how much the surface brightens where flares touch it
};

const FRAG = `precision highp float;
uniform vec2 uRes; uniform float uDpr, uTime, uR, uLevel, uActive, uCorona, uFootGlow;
uniform vec2 uFoot[16];
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n(p); p = p * 2.03 + 17.1; a *= .5; } return v; }
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + 1.), f.x), f.y), f.z); }
float fbm3(vec3 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n3(p); p = p * 2.03 + 17.1; a *= .5; } return v; }
void main(){
  vec2 p = (gl_FragCoord.xy - uRes * .5) / uDpr;
  float r = length(p), th = atan(p.y, p.x), R = uR;
  // flare footpoints brighten the surface where they touch it
  float foot = 0.;
  for (int i = 0; i < 16; i++) { vec2 f = uFoot[i]; if (f.y <= 0.) continue;
    float da = abs(mod(th - f.x + 3.14159, 6.28318) - 3.14159); foot += f.y * exp(-da * da / .008); }
  vec3 col = vec3(0.);
  if (r < R + 1.) {
    float u = clamp(r / R, 0., 1.), mu = sqrt(1. - u * u);
    // 3D: the point on a sphere under this pixel, turned about a slightly tilted axis, so surface features
    // travel across the face and squeeze together towards the edge like on a real rotating star
    vec3 sp = vec3(p / R, mu);                                                  // pixel -> point on the sphere's front face
    float ry = uTime * .12, cy = cos(ry), sy = sin(ry), tx = .35, cx = cos(tx), sx = sin(tx);
    sp = vec3(sp.x * cy + sp.z * sy, sp.y, -sp.x * sy + sp.z * cy);             // spin about the vertical axis
    sp = vec3(sp.x, sp.y * cx - sp.z * sx, sp.y * sx + sp.z * cx);              // axis tilted towards the viewer
    vec3 q = sp * 2.2;
    vec3 w = vec3(fbm3(q + uTime * .12), fbm3(q + 5.2 - uTime * .1), fbm3(q + 9.7 + uTime * .08));   // flowing distortion
    float g = fbm3(q * 2. + w * 2.4 + uTime * .08);                                                  // granulation
    float spark = pow(fbm3(q * 3. - w + uTime * .15), 4.) * .8;                                       // small bright points
    float b = (.32 + .68 * pow(mu, .5)) * (.65 + .6 * g + spark) + foot * uFootGlow * smoothstep(.82, 1., u);
    vec3 c = mix(vec3(.75, .18, .02), vec3(1., .62, .12), smoothstep(.2, .8, b));
    c = mix(c, vec3(1., .93, .7), smoothstep(.8, 1.15, b));
    col = c * b * 1.25 * (1. - smoothstep(R - 1., R + 1., r));
  }
  float d = max(r - R, 0.);
  float st = fbm(vec2(th * 3., d / R * 2. - uTime * .25) + 3.);
  col += vec3(1., .45, .08) * exp(-d / (R * (.16 + .1 * uLevel + .12 * uActive))) * (.45 + .8 * st)
       * uCorona * (.55 + .3 * uLevel + .4 * uActive) * smoothstep(R - 2., R + 1., r) * .9;
  col *= 1. - smoothstep(.75, 1., max(abs(p.x), abs(p.y)) / (uRes.x * .5 / uDpr));   // fade out before the canvas edge
  gl_FragColor = vec4(col, 1.);
}`;

const btn = document.getElementById('aura');
const shade = Object.assign(document.createElement('div'), { id: 'auraShade' });
const cv = Object.assign(document.createElement('canvas'), { id: 'auraCanvas' });
document.body.append(shade); btn.parentNode.append(cv);
const gl = cv.getContext('webgl', { alpha: false, antialias: false });
const star = gl && compile(gl, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}', FRAG, ['p']);
const quad = gl && gl.createBuffer();
const flares = star && new Flares(gl);
const feet = new Float32Array(32);
let hovering = false, level = 0, active = 1, time = 0, last = 0;

function size() { const d = devicePixelRatio || 1; cv.width = cv.height = Math.round(cv.clientWidth * d); gl.viewport(0, 0, cv.width, cv.height); }

function frame(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; time += dt * STAR.surfaceSpeed;
  level += ((hovering ? 1 : 0) - level) * Math.min(1, dt * 4 / STAR.growTime);
  active = 1;
  const scale = 1 + STAR.grow * level, R = btn.offsetWidth / 2 * scale, d = devicePixelRatio || 1;
  const y = STAR.drop + STAR.hoverDrop * level;
  btn.style.transform = `translate(-50%,calc(-50% + ${y}px)) scale(${scale})`;
  cv.style.transform = `translate(-50%,calc(-50% + ${y}px))`;
  shade.style.opacity = level * STAR.dim;
  flares.update(dt, true);

  gl.useProgram(star.program);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = star.u;
  gl.uniform2f(u.uRes, cv.width, cv.height); gl.uniform1f(u.uDpr, d); gl.uniform1f(u.uTime, time); gl.uniform1f(u.uR, R);
  gl.uniform1f(u.uLevel, level); gl.uniform1f(u.uActive, active); gl.uniform1f(u.uCorona, STAR.corona); gl.uniform1f(u.uFootGlow, STAR.footGlow);
  gl.uniform2fv(u.uFoot, flares.footpoints(feet));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  flares.draw([cv.width, cv.height], d, cv.clientWidth / 2, R);
  requestAnimationFrame(frame);
}

if (star) {
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  size(); addEventListener('resize', size); requestAnimationFrame(frame);
} else { btn.classList.add('nogl'); cv.remove(); }   // no WebGL: a static CSS star instead
btn.addEventListener('mouseenter', () => { hovering = true; });
btn.addEventListener('mouseleave', () => { hovering = false; });
btn.addEventListener('click', () => btn.setAttribute('aria-pressed', document.body.classList.toggle('solar')));
