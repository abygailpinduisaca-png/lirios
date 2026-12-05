const TAU = Math.PI * 2;
const cv = document.getElementById('gl');
const gl = cv.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });

let _s = 20261118;
function rand() {
  _s = (_s * 1664525 + 1013904223) >>> 0;
  return _s / 4294967296;
}
const rnd = (a, b) => a + rand() * (b - a);
const clamp = (x, a = 0, b = 1) => x < a ? a : (x > b ? b : x);
const smooth = (a, b, x) => {
  x = clamp((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const norm = v => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const LIGHT = norm([-0.3, 0.5, 0.8]);

const PTS = [];
const STREAKS = [];

function put(arr, p, c, v, seed, flag, illP) {
  arr.push(p[0], p[1], p[2], c[0], c[1], c[2], v, seed, flag, illP[0], illP[1], illP[2]);
}

function frame(center, axis) {
  const Z = norm(axis);
  let X = cross([0, 1, 0], Z);
  if (Math.hypot(...X) < 1e-3) X = [1, 0, 0];
  X = norm(X);
  const Y = cross(Z, X);
  return {
    p: p => [
      center[0] + X[0] * p[0] + Y[0] * p[1] + Z[0] * p[2],
      center[1] + X[1] * p[0] + Y[1] * p[1] + Z[1] * p[2],
      center[2] + X[2] * p[0] + Y[2] * p[1] + Z[2] * p[2]
    ],
    v: v => norm([
      X[0] * v[0] + Y[0] * v[1] + Z[0] * v[2],
      X[1] * v[1] + Y[1] * v[1] + Z[1] * v[2],
      X[2] * v[0] + Y[2] * v[1] + Z[2] * v[2]
    ])
  };
}

function buildLily(center, axis, scale, rotOffset) {
  const F = frame(center, axis);
  const petals = 6;

  for (let i = 0; i < petals; i++) {
    const layer = i % 2;
    const baseAngle = rotOffset + (i * TAU) / petals;
    const len = scale * (layer === 0 ? 1.15 : 1.02);
    const maxW = scale * (layer === 0 ? 0.42 : 0.35);
    const flare = layer === 0 ? 1.18 : 0.95;

    const uSteps = 85;
    const vSteps = 50;

    for (let iu = 0; iu <= uSteps; iu++) {
      const u = iu / uSteps;
      const widthEnv = Math.sin(Math.pow(u, 0.7) * Math.PI);
      const halfW = maxW * widthEnv;

      const rDist = len * Math.sin(u * 1.22) * flare;
      const zLift = len * Math.cos(u * 1.3) * 0.72 - Math.pow(u, 2.6) * len * 0.48;

      for (let iv = -vSteps; iv <= vSteps; iv++) {
        const v = iv / vSteps;
        const absV = Math.abs(v);
        const isEdge = absV > 0.90;

        if (!isEdge && rand() > 0.60) continue;

        const cup = (1 - v * v) * 0.08 * scale * Math.sin(u * Math.PI);
        const lx = rDist;
        const ly = v * halfW;
        const lz = zLift - cup + absV * 0.03 * scale;

        const ca = Math.cos(baseAngle);
        const sa = Math.sin(baseAngle);
        const px = lx * ca - ly * sa;
        const py = lx * sa + ly * ca;
        const pz = lz;

        const worldP = F.p([px, py, pz]);
        
        // Posición alterna para la ilusión óptica (espirales y ondas expansivas)
        const illAngle = baseAngle + u * TAU * 1.5;
        const illRadius = rnd(0.3, 1.4);
        const illP = [
          Math.cos(illAngle) * illRadius,
          Math.sin(illAngle) * illRadius + (u - 0.5) * 1.2,
          (v * 0.8) + Math.sin(u * TAU) * 0.4
        ];

        const worldN = F.v([Math.sin(u) * ca, Math.sin(u) * sa, Math.cos(u * 0.7)]);
        const diff = clamp(dot(worldN, LIGHT) * 0.5 + 0.55, 0.3, 1.1);

        const midStripe = (1.0 - smooth(0.0, 0.4, absV)) * (1.0 - smooth(0.4, 0.85, u));
        const edgeRim = smooth(0.88, 1.0, absV);

        let col = [0.75, 0.02, 0.22];
        if (midStripe > 0.02) col = mix3(col, [0.95, 0.75, 0.05], midStripe * 0.9);
        if (u < 0.22) col = mix3([0.45, 0.78, 0.22], col, smooth(0.03, 0.22, u));
        col = mix3(col, [0.96, 0.96, 0.98], edgeRim * 0.85);

        const spotNoise = Math.sin(u * 55.0 + i * 2.5) * Math.cos(v * 35.0 - i);
        if (u > 0.12 && u < 0.65 && absV < 0.6 && (spotNoise > 0.78 || rand() < 0.04)) {
          col = [0.03, 0.01, 0.02];
        }

        col = [col[0] * diff, col[1] * diff, col[2] * diff];
        put(PTS, worldP, col, isEdge ? 1.3 : 1.1, rand() * 100, isEdge ? 0.6 : 0.0, illP);
      }
    }
  }

  // Estambres y polen con morphing
  for (let s = 0; s < 6; s++) {
    const sa = rotOffset + (s * TAU) / 6 + 0.2;
    const sLen = scale * 0.8;
    for (let k = 0; k <= 25; k++) {
      const t = k / 25;
      const r = Math.sin(t * 1.1) * scale * 0.25;
      const z = t * sLen;
      const p = F.p([Math.cos(sa) * r, Math.sin(sa) * r, z]);
      const col = mix3([0.5, 0.8, 0.1], [0.98, 0.85, 0.1], t);
      const illP = [p[0] * 1.8 + rnd(-0.2, 0.2), p[1] * 1.8 + rnd(-0.2, 0.2), p[2] * 1.5];
      put(PTS, p, col, 1.2, rand() * 100, 0.0, illP);
    }
  }
}

function buildBud(center, axis, scale, colorA, colorB) {
  const F = frame(center, axis);
  for (let iu = 0; iu <= 35; iu++) {
    const u = iu / 35;
    const radius = Math.sin(Math.pow(u, 0.7) * Math.PI) * scale * 0.2;
    const z = (u - 0.25) * scale * 0.9;
    for (let it = 0; it < 24; it++) {
      const theta = (it / 24) * TAU;
      const p = F.p([Math.cos(theta) * radius, Math.sin(theta) * radius, z]);
      const col = mix3(colorA, colorB, u);
      const illP = [p[0] * 1.5, p[1] * 1.5, p[2] * 1.2];
      put(PTS, p, col, 1.1, rand() * 100, 0.0, illP);
    }
  }
}

// Posiciones de los lirios
buildLily([ 0.35,  0.15,  0.25], [ 0.15,  0.2,  0.95], 0.58, 0.2);
buildLily([-0.42,  0.45, -0.15], [-0.5,   0.3,  0.8],  0.48, 1.4);
buildLily([-0.38, -0.42,  0.2],  [-0.3,  -0.5,  0.8],  0.50, 2.3);
buildLily([ 0.40, -0.48, -0.25], [ 0.35, -0.4,  0.85], 0.42, 0.9);

buildBud([ 0.05,  0.75, -0.2],  [ 0.1,   0.95, 0.2], 0.35, [0.4, 0.6, 0.15], [0.65, 0.75, 0.22]);
buildBud([ 0.52, -0.62, -0.1],  [ 0.3,  -0.85, 0.3], 0.38, [0.85, 0.7, 0.2],  [0.8, 0.4, 0.45]);

for (let i = 0; i < 90; i++) {
  const sy = rnd(-1.4, 1.4);
  const sz = rnd(-1.0, 1.0);
  const sx = rnd(-1.8, 1.8);
  put(STREAKS, [sx, sy, sz], [0.6, 0.58, 0.68], 0.22, rand() * 100, 0.0, [sx * 1.2, sy * 0.5, sz]);
}

const vsSource = `
  attribute vec3 aPos;
  attribute vec3 aCol;
  attribute float aVal;
  attribute float aSeed;
  attribute float aFlag;
  attribute vec3 aIllP;

  uniform float uTime;
  uniform float uAspect;
  uniform vec2 uRot;

  varying vec3 vCol;
  varying float vAlpha;

  mat3 rotY(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
  }

  mat3 rotX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
  }

  void main() {
    // Transición suave entre la ilusión óptica y la forma normal del lirio
    float morph = sin(uTime * 0.6) * 0.5 + 0.5; // Oscila entre 0 (ilusión) y 1 (lirio perfecto)
    morph = smoothstep(0.1, 0.9, morph); // Hace la transición más limpia y dramática

    vec3 baseTarget = mix(aIllP, aPos, morph);

    float ay = uTime * 0.25 + uRot.x;
    float ax = sin(uTime * 0.15) * 0.08 + uRot.y;

    vec3 p = baseTarget;
    float wave = sin(uTime * 1.6 + aSeed) * 0.003 * aFlag;
    p += vec3(wave, wave * 0.4, -wave);

    p = rotY(ay) * rotX(ax) * p;

    float z = p.z + 2.3;
    vec2 proj = p.xy / z;
    proj.x /= uAspect;

    gl_Position = vec4(proj * 1.6, p.z * 0.18, 1.0);
    gl_PointSize = clamp((3.6 * aVal) / z, 0.9, 4.8);

    vCol = aCol;
    vAlpha = clamp(aVal * (1.1 - z * 0.14), 0.2, 0.95);
  }
`;

const fsSource = `
  precision mediump float;
  varying vec3 vCol;
  varying float vAlpha;
  uniform float uIsPoint;

  void main() {
    float alpha = vAlpha;
    if (uIsPoint > 0.5) {
      vec2 c = gl_PointCoord - 0.5;
      float d = length(c);
      if (d > 0.5) discard;
      alpha *= smoothstep(0.5, 0.08, d);
    }
    gl_FragColor = vec4(vCol, alpha);
  }
`;

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSource));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSource));
gl.linkProgram(prog);
gl.useProgram(prog);

function createBuffer(arr) {
  if (arr.length === 0) return { buf: null, count: 0 };
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
  return { buf, count: arr.length / 12 }; // 12 valores por vértice ahora
}

const bufPts = createBuffer(PTS);
const bufStreaks = createBuffer(STREAKS);

const locPos = gl.getAttribLocation(prog, 'aPos');
const locCol = gl.getAttribLocation(prog, 'aCol');
const locVal = gl.getAttribLocation(prog, 'aVal');
const locSeed = gl.getAttribLocation(prog, 'aSeed');
const locFlag = gl.getAttribLocation(prog, 'aFlag');
const locIllP = gl.getAttribLocation(prog, 'aIllP');

const uTime = gl.getUniformLocation(prog, 'uTime');
const uAspect = gl.getUniformLocation(prog, 'uAspect');
const uRot = gl.getUniformLocation(prog, 'uRot');
const uIsPoint = gl.getUniformLocation(prog, 'uIsPoint');

function bindAttributes(bufferObj) {
  if (!bufferObj.buf) return;
  gl.bindBuffer(gl.ARRAY_BUFFER, bufferObj.buf);
  const stride = 12 * 4;
  gl.enableVertexAttribArray(locPos);
  gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(locCol);
  gl.vertexAttribPointer(locCol, 3, gl.FLOAT, false, stride, 3 * 4);
  gl.enableVertexAttribArray(locVal);
  gl.vertexAttribPointer(locVal, 1, gl.FLOAT, false, stride, 6 * 4);
  gl.enableVertexAttribArray(locSeed);
  gl.vertexAttribPointer(locSeed, 1, gl.FLOAT, false, stride, 7 * 4);
  gl.enableVertexAttribArray(locFlag);
  gl.vertexAttribPointer(locFlag, 1, gl.FLOAT, false, stride, 8 * 4);
  gl.enableVertexAttribArray(locIllP);
  gl.vertexAttribPointer(locIllP, 3, gl.FLOAT, false, stride, 9 * 4);
}

let rotX = 0, rotY = 0, dragging = false, lastX = 0, lastY = 0;
window.addEventListener('pointerdown', e => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener('pointerup', () => dragging = false);
window.addEventListener('pointermove', e => {
  if (!dragging) return;
  rotX += (e.clientX - lastX) * 0.007;
  rotY += (e.clientY - lastY) * 0.007;
  lastX = e.clientX;
  lastY = e.clientY;
});

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = window.innerWidth * dpr;
  cv.height = window.innerHeight * dpr;
  gl.viewport(0, 0, cv.width, cv.height);
}
window.addEventListener('resize', resize);
resize();

gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

const startTime = performance.now();
function render(now) {
  const t = (now - startTime) * 0.001;

  gl.clearColor(0.0, 0.0, 0.0, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  gl.uniform1f(uTime, t);
  gl.uniform1f(uAspect, cv.width / cv.height);
  gl.uniform2f(uRot, rotX, rotY);

  if (bufStreaks.count > 0) {
    gl.uniform1f(uIsPoint, 0.0);
    bindAttributes(bufStreaks);
    gl.drawArrays(gl.POINTS, 0, bufStreaks.count);
  }

  if (bufPts.count > 0) {
    gl.uniform1f(uIsPoint, 1.0);
    bindAttributes(bufPts);
    gl.drawArrays(gl.POINTS, 0, bufPts.count);
  }

  requestAnimationFrame(render);
}

requestAnimationFrame(render);