// The invitation is a seat at the concert: a closed curtain, a Christmas garland
// with its lights off and the audience waiting. Turning on the lights, one note
// each, opens the curtain on the stage where the Todo Nuevo logo shines.
//
// Two canvases: WebGL paints the stage and the velvet (so the bulbs really
// light the folds), 2D paints the garland, the bulbs, the snow and the audience.

export const BULBS = 14; // one per note of the first two lines of the carol

const AUDIENCE = '/eventos/todo-nuevo/publico.webp';
const NIGHT = '14, 21, 29';

interface Events {
  /** A bulb was turned on; `lit` is how many there are now */
  onLight(lit: number): void;
  /** The last bulb is on and the curtain starts to move */
  onCurtain(): void;
  /** There is enough stage in sight for the logo */
  onOpen(): void;
  /** A tap that was not for any bulb */
  onTap(): void;
}

export interface Show {
  open(): void;
  close(): void;
  destroy(): void;
}

const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }';

// Distances are CSS pixels from the top left corner
const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float scale, time, open, power, ground;
uniform vec3 bulbs[${BULBS}];
uniform sampler2D trees;

const vec3 GOLD = vec3(1., .72, .40);
const vec3 BLUE = vec3(.34, .56, .84);

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

vec3 stage(vec2 p) {
  float middle = (p.x - size.x * .5) / size.x;
  vec3 c = mix(vec3(.030, .060, .090), vec3(.085, .150, .205), smoothstep(0., 1., p.y / ground));
  c += GOLD * .46 * power * exp(-pow((p.y - ground) / (size.y * .1), 2.)) * exp(-middle * middle * 4.);
  // Spotlights swaying through the haze
  float haze = .55 + .6 * noise(p / 110. + vec2(time * .12, time * -.07)) * noise(p / 41. - time * .05);
  for (int i = 0; i < 6; i++) {
    float f = float(i);
    vec2 d = p - vec2(size.x * (f + .5) / 6., -40.);
    float a = (.5 - (f + .5) / 6.) * 1.1 + .17 * sin(time * (.21 + .04 * f) + f * 1.9);
    float along = d.y * cos(a) + d.x * sin(a);
    float across = d.x * cos(a) - d.y * sin(a);
    float w = 5. + along * .075;
    float beam = exp(-across * across / (w * w)) * exp(-along / (size.y * .7));
    c += mix(GOLD, BLUE, mod(f, 2.)) * beam * haze * .55 * power;
  }
  if (p.y > ground) {
    float t = (p.y - ground) / (size.y - ground);
    float shine = .5 + .5 * noise(vec2(p.x / 5., p.y / 70.));
    c = vec3(.030, .042, .055) + GOLD * .40 * power * shine * exp(-t * 3.5) * exp(-middle * middle * 5.);
  }
  vec4 tree = texture2D(trees, p / size) * step(p.y, ground + 3.);
  float twinkle = .72 + .28 * sin(time * 2.2 + hash(floor(p / 14.)) * 40.);
  float spark = smoothstep(.62, .95, tree.r);
  return c * (1. - tree.a) + tree.rgb * mix(.25 + .75 * power, power * twinkle * 1.25, spark);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x / scale, size.y - gl_FragCoord.y / scale);
  float left = step(p.x, size.x * .5);
  float side = left * 2. - 1.;
  float fromWing = mix(size.x - p.x, p.x, left);
  float v = clamp(p.y / ground, 0., 1.);

  // The top is pulled first and the cloth follows
  float o = smoothstep(0., 1., clamp(open * 1.4 - v * .4, 0., 1.));
  float gathered = size.x * .07 + 2.;
  float edge = mix(size.x * .5 + .5, gathered + 10. * v, o);
  edge += sin(v * 4. + time * 2.) * 9. * o * (1. - o) * 4. * v;
  float u = fromWing / edge;

  float pleats = floor(size.x / 92.) + 2.;
  float x = u * pleats + .3 * noise(vec2(u * pleats * .6 + left * 9., v * 1.8)) + .12 * sin(v * 3. + u * 5.);
  float phase = x * 6.2832;
  float depth = sin(phase) + .32 * sin(phase * 2. + 1.3 + v * 1.5);
  float hem = ground + 6. + depth * 3.;

  vec3 c;
  if (u > 1. || p.y > hem) {
    c = stage(p);
    // Shadow of the cloth, and the light that escapes under it before the show
    if (p.y < hem) c *= .45 + .55 * smoothstep(0., 60., fromWing - edge);
    else if (u < 1.) c += GOLD * (1. - power) * (.34 * exp(-(p.y - hem) / 8.) + .13 * exp(-(p.y - hem) / 60.));
  } else {
    float slope = (cos(phase) + .64 * cos(phase * 2. + 1.3 + v * 1.5)) * mix(.85, 1.5, o) * side;
    vec3 normal = normalize(vec3(-slope, 0., 1.));
    float shade = .22 + .78 * smoothstep(-1.25, 1.1, depth);
    float tassels = step(hem - 18., p.y);
    float trim = max(step(hem - 25., p.y), step(edge - 2.5, fromWing));
    float threads = mix(1., .55 + .45 * step(.4, fract(p.x / 3.2)), tassels);
    vec3 cloth = mix(vec3(.085, .165, .250), vec3(.62, .40, .20) * threads, trim);

    vec3 key = normalize(vec3((size.x * .5 - p.x) / size.x * 1.6, 0., .9));
    float lambert = max(dot(normal, key), 0.);
    float sheen = pow(1. - normal.z, 1.6);
    c = cloth * (.30 + .95 * lambert) * shade;
    c += vec3(.16, .26, .36) * sheen * lambert * shade * (1. - trim);
    c *= mix(1.15, .62, v);
    for (int i = 0; i < ${BULBS}; i++) {
      vec2 q = bulbs[i].xy - p;
      float facing = max(dot(normal, normalize(vec3(q, 60.))), 0.);
      c += GOLD * (dot(cloth, vec3(.5)) + .03) * bulbs[i].z * facing * shade / (1. + dot(q, q) / 4200.);
    }
    c += GOLD * cloth * .5 * power * lambert * shade;
  }
  c *= .35 + .65 * smoothstep(-30., 110., p.y); // quiet behind the church name
  gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - .5) / 160., 1.);
}`;

const between = (low: number, v: number, high: number) => Math.max(low, Math.min(high, v));
const clamp = (v: number) => between(0, v, 1);
const random = (low: number, high: number) => low + Math.random() * (high - low);
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

function sheet(width: number, height: number, ratio: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  const g = canvas.getContext('2d')!;
  g.scale(ratio, ratio);
  g.lineCap = 'round';
  return [canvas, g] as const;
}

// ---- Christmas decoration, drawn once

const PINE = [
  ['#0b1f1a', '#0f2a22', '#12332a'],
  ['#17402f', '#1d4d38', '#215540'],
  ['#2f6b4a', '#3f7d55', '#5d9467', '#8aa873'],
];

/** A tuft of pine needles that points to `angle` */
function tuft(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  length: number,
  tone: number
) {
  g.strokeStyle = pick(PINE[tone]);
  g.lineWidth = tone === 2 ? 0.9 : 1.4;
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = angle + random(-0.55, 0.55);
    const l = length * random(0.6, 1);
    const [dx, dy] = [Math.cos(a) * l, Math.sin(a) * l];
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dx * 0.6, y + dy * 0.6, x + dx, y + dy + l * 0.12);
  }
  g.stroke();
}

function ball(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  [light, color, dark]: string[]
) {
  const glass = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
  glass.addColorStop(0, light);
  glass.addColorStop(0.45, color);
  glass.addColorStop(1, dark);
  g.fillStyle = glass;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/** Soft warm light around a point */
function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, strength: number) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, `rgba(255, 196, 108, ${strength})`);
  light.addColorStop(0.15, `rgba(255, 176, 86, ${strength * 0.6})`);
  light.addColorStop(0.45, `rgba(255, 154, 66, ${strength * 0.16})`);
  light.addColorStop(1, 'rgba(255, 150, 64, 0)');
  g.fillStyle = light;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

const BAUBLES = [
  ['#fff3da', '#e0a75f', '#7a4a1e'],
  ['#fff8ee', '#f0d2a8', '#9a7246'],
  ['#b9d3ea', '#3d6488', '#142636'],
];
const BERRY = ['#ff9a86', '#c22f2c', '#5d0f14'];

function bow(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const satin = g.createLinearGradient(x - s, y - s * 0.6, x + s, y + s);
  satin.addColorStop(0, '#fbe6c6');
  satin.addColorStop(0.4, '#e3ab67');
  satin.addColorStop(0.6, '#f6d3a0');
  satin.addColorStop(1, '#b3702f');
  g.lineJoin = 'round';
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(94, 52, 18, .7)';
  for (const side of [-1, 1]) {
    const at = (dx: number, dy: number) => [x + dx * s * side, y + dy * s] as const;
    g.fillStyle = satin;
    g.beginPath(); // tail
    g.moveTo(...at(0, 0));
    g.bezierCurveTo(...at(0.15, 0.5), ...at(0.55, 0.7), ...at(0.5, 1.55));
    g.lineTo(...at(0.72, 1.36));
    g.lineTo(...at(0.95, 1.5));
    g.bezierCurveTo(...at(0.95, 0.8), ...at(0.5, 0.4), ...at(0.1, -0.05));
    g.fill();
    g.stroke();
    g.beginPath(); // loop
    g.moveTo(...at(0, 0));
    g.bezierCurveTo(...at(0.3, -0.75), ...at(1.15, -0.85), ...at(1.15, -0.2));
    g.bezierCurveTo(...at(1.15, 0.4), ...at(0.4, 0.35), ...at(0, 0));
    g.fill();
    g.stroke();
    g.fillStyle = 'rgba(94, 52, 18, .5)';
    g.beginPath(); // inside of the loop
    g.moveTo(...at(0.15, -0.04));
    g.bezierCurveTo(...at(0.5, -0.45), ...at(0.95, -0.5), ...at(0.93, -0.18));
    g.bezierCurveTo(...at(0.9, 0.12), ...at(0.45, 0.12), ...at(0.15, -0.04));
    g.fill();
  }
  ball(g, x, y - s * 0.02, s * 0.24, ['#fff3da', '#e6b06c', '#9a5f28']);
}

function tree(g: CanvasRenderingContext2D, x: number, base: number, height: number) {
  // Six tiers of branches, each one wider at its foot
  const half = (t: number) => height * 0.34 * (1 - t) ** 0.9 * (1.12 - 0.34 * ((t * 6) % 1)) + 2;
  for (let tone = 0; tone < 3; tone++) {
    for (let t = 0; t < 0.97; t += 0.02) {
      const reach = half(t) * (1 - tone * 0.1);
      for (let d = -reach; d <= reach; d += tone === 2 ? 9 : 5) {
        const y = base - t * height + (d / reach) ** 2 * height * 0.03 + random(-4, 2);
        tuft(g, x + d + random(-3, 3), y, Math.PI / 2 - (d / reach) * 1.1, height * 0.05, tone);
      }
    }
  }
  for (let i = 0; i < height / 5; i++) {
    const t = random(0.02, 0.9);
    const px = x + random(-0.9, 0.9) * half(t);
    const py = base - t * height + random(0, 6);
    if (i % 4 === 0) ball(g, px, py, 3.6, pick(BAUBLES));
    else if (i % 9 === 1) ball(g, px, py, 3, BERRY);
    else {
      glow(g, px, py, 6, 0.55);
      ball(g, px, py, 1.7, ['#ffffff', '#fff0cf', '#ffd58c']);
    }
  }
  const top = base - height * 0.99;
  glow(g, x, top, 26, 0.7);
  g.fillStyle = '#fff0cf';
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 3.4 : 9;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    g.lineTo(x + Math.cos(a) * r, top + Math.sin(a) * r);
  }
  g.fill();
}

function createScene(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return { gl, at: (name: string) => gl.getUniformLocation(program, name) };
}

/** `header` and `seats` are the boxes the page keeps for the garland and the audience. */
export function createShow(
  sceneCanvas: HTMLCanvasElement,
  decorCanvas: HTMLCanvasElement,
  header: HTMLElement,
  seats: HTMLElement,
  events: Events
): Show | null {
  const context = decorCanvas.getContext('2d');
  const scene = context && createScene(sceneCanvas);
  if (!context || !scene) return null;
  const g = context;
  const { gl, at } = scene;
  const uniforms = {
    size: at('size'),
    scale: at('scale'),
    time: at('time'),
    open: at('open'),
    power: at('power'),
    ground: at('ground'),
    bulbs: at('bulbs'),
  };

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const [halo, haloPaint] = sheet(160, 160, 1);
  glow(haloPaint, 80, 80, 80, 0.6);
  const bulbs = Array.from({ length: BULBS }, () => ({ x: 0, y: 0, on: false, light: 0 }));
  const flakes = Array.from({ length: 70 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: random(0.7, 2.6),
    phase: random(0, 6.28),
    gold: Math.random() < 0.4,
  }));

  let width = 0;
  let height = 0;
  let ratio = 1;
  let scale = 1;
  let ground = 0;
  let garland: HTMLCanvasElement | null = null;
  let crowd: { lit: HTMLCanvasElement; dark: HTMLCanvasElement; w: number; h: number } | null =
    null;

  let curtain = 0; // 0 closed, 1 open
  let power = 0; // stage lights
  let opening = false;
  let announced = false;
  let queue: { at: number; bulb: number }[] = [];
  let active = 0; // last time something moved fast
  let nextHint = performance.now() + 1200;
  let visible = true;
  let request = 0;
  let last = 0;

  const audience = new Image();
  audience.onload = () => {
    seatAudience();
    wake();
  };
  audience.src = AUDIENCE;

  function seatAudience() {
    if (!audience.naturalWidth || !width) return;
    const h = seats.getBoundingClientRect().height * 1.22; // the rest stays below the picture
    const w = (h * audience.naturalWidth) / audience.naturalHeight;
    const [lit, a] = sheet(w, h, ratio);
    a.drawImage(audience, 0, 0, w, h);
    const [dark, b] = sheet(w, h, ratio);
    b.drawImage(audience, 0, 0, w, h);
    b.globalCompositeOperation = 'source-atop';
    b.fillStyle = 'rgba(8, 13, 20, .7)';
    b.fillRect(0, 0, w, h);
    crowd = { lit, dark, w, h };
  }

  function hangGarland(top: number) {
    const swags = Math.max(2, Math.round(width / 300));
    const sag = between(26, height * 0.05, 48);
    const hang = (x: number) => {
      const t = ((((x / width) * swags) % 1) + 1) % 1;
      return top + sag * 4 * t * (1 - t);
    };
    bulbs.forEach((bulb, i) => {
      bulb.x = ((i + 0.5) / BULBS) * width;
      bulb.y = hang(bulb.x) + 27 + (i % 2) * 5;
    });

    const [canvas, d] = sheet(width, top + sag + 90, ratio);
    d.strokeStyle = '#0a1712';
    d.lineWidth = 1.5;
    d.beginPath();
    for (const bulb of bulbs) {
      d.moveTo(bulb.x, hang(bulb.x) + 8);
      d.lineTo(bulb.x, bulb.y - 8);
    }
    d.stroke();
    for (let tone = 0; tone < 3; tone++) {
      for (let x = -10; x < width + 10; x += 3) {
        const y = hang(x) + random(-4, 4) - tone * 2;
        const along = Math.atan2(hang(x + 2) - hang(x - 2), 4);
        tuft(d, x, y, along + random(0.2, 1.1), 17 - tone * 3, tone);
        tuft(d, x, y, along - random(0.2, 1.1), 15 - tone * 3, tone);
        tuft(d, x, y, along + Math.PI + random(-0.8, 0.8), 14 - tone * 3, tone);
      }
    }
    for (let x = 22, i = 0; x < width; x += random(30, 46), i++) {
      const y = hang(x) + random(-3, 7);
      if (i % 2) ball(d, x, y, random(6, 8.5), pick(BAUBLES));
      else {
        ball(d, x - 4, y + 1, 3.1, BERRY);
        ball(d, x + 3, y - 2, 3.1, BERRY);
        ball(d, x + 1, y + 5, 3.1, BERRY);
      }
    }
    for (let i = 0; i <= swags; i++) bow(d, (i / swags) * width, top + 1, 19);
    garland = canvas;
  }

  function plantTrees() {
    const [canvas, d] = sheet(width, height, scale);
    const tall = between(118, width * 0.21, 290);
    const wing = width * 0.07 + tall * 0.3;
    tree(d, wing, ground - 4, tall);
    tree(d, width - wing, ground - 4, tall);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  }

  function layout() {
    const box = decorCanvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    width = box.width;
    height = box.height;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    decorCanvas.width = Math.round(width * ratio);
    decorCanvas.height = Math.round(height * ratio);
    // Velvet is soft: more pixels than this only heat the phone
    scale = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(1.5e6 / (width * height)));
    sceneCanvas.width = Math.round(width * scale);
    sceneCanvas.height = Math.round(height * scale);
    gl.viewport(0, 0, sceneCanvas.width, sceneCanvas.height);
    ground = height - seats.getBoundingClientRect().height * 0.74;

    hangGarland(header.getBoundingClientRect().bottom - box.top + 2);
    plantTrees();
    seatAudience();
    // Resizing wipes the canvases: draw now or they blink
    cancelAnimationFrame(request);
    last = 0;
    render(performance.now());
  }

  const litCount = () => bulbs.filter((bulb) => bulb.on).length;

  function light(i: number) {
    if (opening || bulbs[i].on) return;
    bulbs[i].on = true;
    active = performance.now();
    events.onLight(litCount());
    if (litCount() === BULBS) {
      opening = true;
      events.onCurtain();
    }
    wake();
  }

  function drawScene(now: number) {
    gl.uniform2f(uniforms.size, width, height);
    gl.uniform1f(uniforms.scale, scale);
    gl.uniform1f(uniforms.time, still ? 4 : (now / 1000) % 3600);
    gl.uniform1f(uniforms.open, curtain);
    gl.uniform1f(uniforms.power, power);
    gl.uniform1f(uniforms.ground, ground);
    gl.uniform3fv(
      uniforms.bulbs,
      bulbs.flatMap((bulb) => [bulb.x, bulb.y, bulb.light])
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function drawBulb(x: number, y: number, lit: number) {
    if (lit > 0.02) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = lit;
      g.drawImage(halo, x - 62, y - 62, 124, 124);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    g.fillStyle = '#26302a';
    g.fillRect(x - 2.6, y - 10, 5.2, 5);
    g.beginPath();
    g.moveTo(x - 3, y - 5);
    g.bezierCurveTo(x - 7.5, y - 1, x - 5, y + 7, x, y + 10);
    g.bezierCurveTo(x + 5, y + 7, x + 7.5, y - 1, x + 3, y - 5);
    g.fillStyle = '#6f5230';
    g.fill();
    g.globalAlpha = lit;
    g.fillStyle = '#ffc66e';
    g.fill();
    ball(g, x, y + 1.5, 5, ['#fffdf4', '#ffeec4', 'rgba(255, 214, 130, 0)']);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255, 255, 255, .55)';
    g.beginPath();
    g.ellipse(x - 2, y - 1, 1, 2.8, 0.3, 0, Math.PI * 2);
    g.fill();
  }

  function drawSnow(t: number) {
    for (const flake of flakes) {
      const depth = flake.r / 2.6;
      const y = ((flake.y + t * (0.018 + depth * 0.03)) % 1) * height;
      const x = flake.x * width + Math.sin(t * 0.5 + flake.phase) * 16 * depth;
      g.globalAlpha = (0.16 + 0.6 * power) * (0.35 + 0.65 * depth);
      g.fillStyle = flake.gold ? '#ffd9a0' : '#f4f8ff';
      g.beginPath();
      g.arc(x, y, flake.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawAudience(t: number) {
    if (!crowd) return;
    const { lit, dark, w, h } = crowd;
    // Centered on the raised arm; mirrored neighbours share the same edge
    const first = width / 2 - w * 0.62;
    for (let k = Math.floor(-first / w); first + k * w < width; k++) {
      const mirrored = k % 2 !== 0;
      const sway = still ? 0 : Math.abs(Math.sin(t * 1.1 + k)) * 2.5 * power;
      g.save();
      g.translate(first + (mirrored ? k + 1 : k) * w, height - h / 1.22 + sway);
      if (mirrored) g.scale(-1, 1);
      g.drawImage(dark, 0, 0, w + 0.5, h);
      g.globalAlpha = power;
      g.drawImage(lit, 0, 0, w + 0.5, h);
      g.restore();
    }
  }

  function drawDecor(now: number) {
    const t = now / 1000;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, width, height);
    if (!still) drawSnow(t);
    if (garland) g.drawImage(garland, 0, 0, garland.width / ratio, garland.height / ratio);
    bulbs.forEach((bulb, i) => {
      const breath = still ? 1 : 0.92 + 0.08 * Math.sin(t * 2.4 + i * 1.7);
      drawBulb(bulb.x, bulb.y, clamp(bulb.light) * breath);
    });
    drawAudience(t);
    const floor = g.createLinearGradient(0, height - 110, 0, height);
    floor.addColorStop(0, `rgba(${NIGHT}, 0)`);
    floor.addColorStop(1, `rgb(${NIGHT})`);
    g.fillStyle = floor;
    g.fillRect(0, height - 110, width, 110);
  }

  function render(now: number) {
    request = 0;
    if (!visible || !width) return;
    const calm = opening ? curtain === 1 && power === 1 : now - active > 1500;
    // Nothing moves fast most of the time: half the frames save battery
    if (!still && calm && now - last < 30) return wake();
    const dt = between(0, (now - last) / 1000, 0.05);
    last = now;

    for (const next of queue.filter((q) => q.at <= now)) light(next.bulb);
    queue = queue.filter((q) => q.at > now);

    // Before the first touch a wink runs along the lights to invite a finger
    const inviting = !still && curtain === 0 && !litCount();
    const wink = (now - nextHint) / 70;
    if (wink > BULBS + 8) nextHint = now + 2600;
    bulbs.forEach((bulb, i) => {
      const goal = bulb.on ? 1 : inviting ? 0.75 * Math.exp(-((wink - i) ** 2) / 2.5) : 0;
      bulb.light = still ? goal : bulb.light + (goal - bulb.light) * (1 - Math.exp(-dt * 14));
    });

    if (still) curtain = power = opening ? 1 : 0;
    else {
      curtain = clamp(curtain + (opening ? dt / 2.6 : -dt / 1.5));
      power = clamp(power + (!opening ? -dt / 0.8 : curtain > 0.2 ? dt / 1.3 : 0));
    }
    if (opening && !announced && curtain > 0.55) {
      announced = true;
      events.onOpen();
    }

    drawScene(now);
    drawDecor(now);
    if (!still || queue.length) wake();
  }

  function wake() {
    if (!request) request = requestAnimationFrame(render);
  }

  // ---- Fingers: touching a bulb, or dragging across them, turns them on
  let previous: number | null = null;
  let played = false;
  const local = (e: PointerEvent) => {
    const box = decorCanvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  function onDown(e: PointerEvent) {
    const { x, y } = local(e);
    previous = x;
    played = false;
    if (queue.length) return;
    const reach = between(14, width / BULBS / 2, 30);
    const touched = bulbs.findIndex(
      (bulb) => !bulb.on && Math.abs(bulb.x - x) < reach && Math.abs(bulb.y - y) < 30
    );
    if (touched < 0) return;
    played = true;
    light(touched);
  }
  function onMove(e: PointerEvent) {
    if (previous === null || queue.length) return;
    const from = previous;
    const { x } = local(e);
    previous = x;
    const crossed = bulbs.flatMap((bulb, i) =>
      !bulb.on && from !== x && (bulb.x - from) * (bulb.x - x) <= 0 ? [i] : []
    );
    if (x < from) crossed.reverse();
    if (crossed.length) played = true;
    crossed.forEach(light);
  }
  const onEnd = () => {
    previous = null;
  };
  const onClick = () => {
    if (!played && !opening && !queue.length) events.onTap();
  };
  const listeners = new AbortController();
  const { signal } = listeners;
  decorCanvas.addEventListener('pointerdown', onDown, { signal });
  decorCanvas.addEventListener('pointermove', onMove, { signal });
  decorCanvas.addEventListener('click', onClick, { signal });
  for (const end of ['pointerup', 'pointercancel', 'pointerleave']) {
    decorCanvas.addEventListener(end, onEnd, { signal });
  }

  const resize = new ResizeObserver(layout);
  resize.observe(decorCanvas);
  const onScreen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  });
  onScreen.observe(decorCanvas);
  layout();

  return {
    open() {
      const now = performance.now();
      queue = bulbs
        .flatMap((bulb, i) => (bulb.on ? [] : [i]))
        .map((bulb, i) => ({ bulb, at: still ? now : now + i * 115 }));
      active = now + queue.length * 115;
      wake();
    },
    close() {
      queue = [];
      opening = announced = false;
      active = performance.now() + 1500;
      nextHint = active + 2500;
      for (const bulb of bulbs) bulb.on = false;
      wake();
    },
    destroy() {
      cancelAnimationFrame(request);
      request = -1; // no more frames
      audience.onload = null;
      listeners.abort();
      resize.disconnect();
      onScreen.disconnect();
    },
  };
}
