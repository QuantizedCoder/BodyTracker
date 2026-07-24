// body3d.js — measurement-driven 3D body viewer (Three.js, vendored locally).
//
// A stylized mannequin is generated procedurally: every body part is a loft of
// superellipse cross-sections whose perimeters are solved numerically to match
// the tape measurements the app actually stores (waist, abdomen, hip, arm,
// thighs, calf, plus bone breadths for wrist/knee). Sections the app doesn't
// measure (bust/chest, shoulders, neck, head) are estimated from sex, height,
// body-fat % and muscle %. Mesh topology is fixed, so a new set of
// measurements becomes a GPU morph target: the body crossfades
// (mesh.morphTargetInfluences[0] 0→1) from the old shape to the new one.
//
// Integration contract with the app (see the Body tab in the .dc.html):
//   window.Body3D.update(payload)  — called from renderVals() on every render;
//     payload = { sex, measurements, labels, ui }. Cheap no-op unless changed.
//   window.Body3D.setView('front'|'side'|'back')
//   <div id="body3dMount"> — the viewer attaches itself whenever this exists.
import * as THREE from './vendor/three.module.min.js';

/* ---------------- small math helpers ---------------- */
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// Monotone cubic interpolation (Fritsch–Carlson). Unlike Catmull-Rom it never
// overshoots, so the silhouette passes exactly through each measured section
// without ripples between them.
function spline(xs, ys) {
  const n = xs.length;
  if (n === 1) return () => ys[0];
  const d = new Array(n - 1), m = new Array(n);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = Math.hypot(a, b);
    if (h > 3) { m[i] = (3 / h) * a * d[i]; m[i + 1] = (3 / h) * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; (xs[mid] <= x ? lo = mid : hi = mid); }
    const h0 = xs[lo + 1] - xs[lo], t = (x - xs[lo]) / h0;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[lo] + (t3 - 2 * t2 + t) * h0 * m[lo]
         + (-2 * t3 + 3 * t2) * ys[lo + 1] + (t3 - t2) * h0 * m[lo + 1];
  };
}

// Superellipse point on the unit curve; n=2 is a circle, higher n is boxier
// (flatter front/back — torsos are not round).
function superPoint(theta, n) {
  const c = Math.cos(theta), s = Math.sin(theta), e = 2 / n;
  return [Math.sign(c) * Math.pow(Math.abs(c), e), Math.sign(s) * Math.pow(Math.abs(s), e)];
}

function superPerimeter(a, b, n) {
  const N = 96;
  let p = 0, px = 0, py = 0;
  for (let i = 0; i <= N; i++) {
    const [cx, cy] = superPoint((i / N) * Math.PI * 2, n);
    const x = a * cx, y = b * cy;
    if (i) p += Math.hypot(x - px, y - py);
    px = x; py = y;
  }
  return p;
}

// Solve semi-axes (metres) of a superellipse with aspect ratio k = depth/width
// whose perimeter equals a measured circumference in cm. Ramanujan's ellipse
// approximation seeds it; one numeric rescale makes it exact for the actual
// exponent, so the rendered section truly measures what the tape did.
function solveAB(Ccm, k, n) {
  const C = Ccm / 100;
  const fk = 3 * (1 + k) - Math.sqrt((3 + k) * (1 + 3 * k));
  let a = C / (Math.PI * fk), b = k * a;
  const s = C / superPerimeter(a, b, n);
  return { a: a * s, b: b * s };
}

/* ---------------- measurements → shape parameters ---------------- */
// Returns everything the geometry builders need: control sections for each
// loft, limb placement transforms, and world-space label anchor points.
function deriveShape(m, sex) {
  const F = sex !== 'M';
  const estatura = m.estaturaCm || (F ? 165 : 175);
  const H = estatura / 100, Hcm = estatura;
  const peso = m.pesoKg || (F ? 62 : 76);
  const imc = peso / (H * H);
  const bmiF = clamp(imc / 22.5, 0.75, 1.7);
  const grasa = m.grasaPct != null ? m.grasaPct : (F ? 28 : 20);
  const musculo = m.musculoPct != null ? m.musculoPct : (F ? 33 : 39);
  const fat = clamp((grasa - (F ? 28 : 20)) / 15, -0.7, 1.3);
  const musc = clamp((musculo - (F ? 32 : 38)) / 14, -0.6, 1.1);
  const c = m.circ || {}, dm = m.diametros || {};

  // Measured circumferences (cm), with height/BMI-scaled fallbacks so a
  // subject with partial data still gets a plausible body.
  const cintura = c.cintura || Hcm * (F ? 0.415 : 0.45) * bmiF;
  const abdomen = c.abdomen || cintura * 1.09;
  const cadera = c.cadera || Hcm * (F ? 0.60 : 0.555) * Math.pow(bmiF, 0.7);
  const brazo = c.brazo || Hcm * 0.175 * bmiF;
  const musloSup = c.musloSuperior || Hcm * (F ? 0.345 : 0.325) * Math.pow(bmiF, 0.8);
  const musloInf = c.musloInferior || musloSup * 0.9;
  const pantorrilla = c.pantorrilla || Hcm * 0.218 * Math.pow(bmiF, 0.6);
  const bioest = (dm.bioestiloideo || Hcm * (F ? 0.0285 : 0.0315)) / 100; // wrist breadth, m

  // Estimated sections (not in the data): bust/chest, underbust, neck, shoulders.
  const chest = F
    ? cadera * 0.93 + fat * 2
    : clamp(abdomen * 1.08 + musc * 5, cintura * 1.02, cintura * 1.42);
  const underbust = F ? chest * 0.85 : chest * 0.97;
  const neckC = Hcm * (F ? 0.192 : 0.216) + musc * 1.5 + fat * 1;
  const shoulderHalf = H * (F ? 0.116 : 0.128) * (1 + musc * 0.05);

  const kR = fat * 0.05; // higher body fat → rounder cross-sections
  const S = {
    hip: solveAB(cadera, (F ? 0.72 : 0.77) + kR, 2.3),
    waist: solveAB(cintura, (F ? 0.74 : 0.80) + kR, 2.35),
    abd: solveAB(abdomen, 0.80 + kR + fat * 0.04, 2.3),
    bust: solveAB(chest, F ? 0.80 : 0.72, 2.3),
    ub: solveAB(underbust, 0.74, 2.35),
    neck: solveAB(neckC, 0.92, 2.0),
    thighUp: solveAB(musloSup, 0.95, 2.08),
    thighLow: solveAB(musloInf, 0.95, 2.05),
    knee: solveAB(musloInf * 0.9, 0.98, 2.05),
    calf: solveAB(pantorrilla, 1.0, 2.05),
    ankle: solveAB(pantorrilla * 0.62, 0.94, 2.05),
    bicep: solveAB(brazo, 1.0, 2.02),
  };

  // Torso profile offsets (all relative to the waist depth so the back line
  // stays anatomical): glutes push back, belly and bust push forward. These
  // come straight from the measured depth differences, so a growing abdomen
  // measurement visibly becomes a rounder front.
  const bW = S.waist.b;
  const zHip = -Math.max(0, S.hip.b - bW) * ((F ? 0.6 : 0.42) + fat * 0.12);
  const zAbd = Math.max(0, S.abd.b - bW) * (0.62 + fat * 0.1);
  const zBust = Math.max(0, S.bust.b - S.ub.b) * (F ? 1.0 : 0.5) + H * 0.004;
  const headRx = H * 0.047, headRz = H * 0.058;
  const nA = S.neck.a, nB = S.neck.b;

  const torso = [
    // pelvis tucks in between the thighs instead of capping flat above them
    { t: H * 0.455, a: S.hip.a * 0.58, b: S.hip.b * 0.70, n: 2.25, ox: 0, oy: zHip * 0.45 },
    { t: H * 0.50, a: S.hip.a * 0.94, b: S.hip.b * 0.97, n: 2.3, ox: 0, oy: zHip * 0.85 },
    { t: H * 0.53, a: S.hip.a, b: S.hip.b, n: 2.3, ox: 0, oy: zHip },
    { t: H * 0.60, a: S.abd.a, b: S.abd.b, n: 2.3, ox: 0, oy: zAbd },
    { t: H * 0.64, a: S.waist.a, b: S.waist.b, n: 2.35, ox: 0, oy: 0 },
    { t: H * 0.68, a: S.ub.a, b: S.ub.b, n: 2.35, ox: 0, oy: Math.max(0, S.ub.b - bW) * 0.4 },
    { t: H * 0.725, a: S.bust.a, b: S.bust.b, n: 2.3, ox: 0, oy: zBust },
    { t: H * 0.765, a: shoulderHalf * 0.84, b: S.bust.b * 0.9, n: 2.4, ox: 0, oy: zBust * 0.45 },
    { t: H * 0.815, a: shoulderHalf * 0.72, b: nB * 1.7, n: 2.3, ox: 0, oy: 0 },
    { t: H * 0.855, a: nA * 1.22, b: nB * 1.25, n: 2.1, ox: 0, oy: H * 0.004 },
    { t: H * 0.875, a: nA, b: nB, n: 2.0, ox: 0, oy: H * 0.004 },
    { t: H * 0.892, a: nA * 1.02, b: nB * 1.05, n: 2.0, ox: 0, oy: H * 0.006 },
    { t: H * 0.908, a: headRx * 0.8, b: headRz * 0.85, n: 2.0, ox: 0, oy: H * 0.008 },
    { t: H * 0.945, a: headRx, b: headRz, n: 2.0, ox: 0, oy: H * 0.004 },
    { t: H * 0.985, a: headRx * 0.72, b: headRz * 0.7, n: 2.0, ox: 0, oy: 0 },
    { t: H * 0.999, a: headRx * 0.3, b: headRz * 0.3, n: 2.0, ox: 0, oy: 0 },
  ];

  // Arm, in local coordinates: y = 0 at the shoulder pivot, negative
  // downwards. Deltoid and mid-bicep come from the measured arm girth; the
  // wrist comes from the measured bi-styloid bone breadth. The hand is a
  // stylized mannequin paddle.
  const rB = S.bicep;
  const wrA = bioest * 0.62, wrB = bioest * 0.5;
  const delt = 1.14 + musc * 0.12;
  const armSections = [
    { t: -H * 0.452, a: wrA * 0.85, b: wrB * 0.55, n: 2.4, ox: 0, oy: 0 },   // fingertips
    { t: -H * 0.415, a: wrA * 1.3, b: wrB * 0.72, n: 2.6, ox: 0, oy: 0 },    // palm
    { t: -H * 0.375, a: wrA * 1.15, b: wrB * 0.85, n: 2.5, ox: 0, oy: 0 },
    { t: -H * 0.345, a: wrA, b: wrB, n: 2.2, ox: 0, oy: 0 },                 // wrist (measured)
    { t: -H * 0.30, a: (rB.a * 0.86 + wrA) / 2, b: (rB.b * 0.84 + wrB) / 2, n: 2.1, ox: 0, oy: 0 },
    { t: -H * 0.24, a: rB.a * 0.85, b: rB.b * 0.83, n: 2.05, ox: 0, oy: 0 }, // forearm belly
    { t: -H * 0.185, a: rB.a * 0.82, b: rB.b * 0.84, n: 2.05, ox: 0, oy: 0 },// elbow
    { t: -H * 0.13, a: rB.a, b: rB.b, n: 2.02, ox: 0, oy: 0 },               // mid-bicep (measured)
    { t: -H * 0.045, a: rB.a * delt, b: rB.b * delt, n: 2.05, ox: 0, oy: 0 },// deltoid
    { t: H * 0.012, a: rB.a * 0.9, b: rB.b * 0.9, n: 2.05, ox: 0, oy: 0 },   // buried in torso
  ];
  const armPivot = { x: shoulderHalf * 0.84, y: H * 0.805 };
  const armAngle = 0.18 + (S.hip.a / H) * 0.55; // A-pose opens up for wider hips

  // Leg, local coordinates: t is real height, x centered on the leg axis; a
  // small rotation about the hip brings the ankles inwards for a natural stance.
  const legSections = [
    { t: H * 0.030, a: S.ankle.a * 1.02, b: S.ankle.b * 1.02, n: 2.05, ox: 0, oy: -H * 0.004 },
    { t: H * 0.055, a: S.ankle.a, b: S.ankle.b, n: 2.05, ox: 0, oy: -H * 0.004 },
    { t: H * 0.12, a: S.calf.a * 0.8, b: S.calf.b * 0.8, n: 2.05, ox: 0, oy: -H * 0.006 },
    { t: H * 0.215, a: S.calf.a, b: S.calf.b, n: 2.05, ox: 0, oy: -H * 0.008 }, // calf (measured)
    { t: H * 0.26, a: S.knee.a * 0.95, b: S.knee.b * 0.95, n: 2.05, ox: 0, oy: H * 0.002 },
    { t: H * 0.29, a: S.knee.a, b: S.knee.b, n: 2.05, ox: 0, oy: H * 0.006 },
    { t: H * 0.33, a: S.thighLow.a, b: S.thighLow.b, n: 2.05, ox: 0, oy: H * 0.004 }, // measured
    { t: H * 0.45, a: S.thighUp.a, b: S.thighUp.b, n: 2.08, ox: 0, oy: 0 },           // measured
    { t: H * 0.55, a: S.thighUp.a * 1.05, b: S.thighUp.b * 1.18, n: 2.1, ox: 0, oy: zHip * 0.8 },
  ];
  const legPivotX = S.hip.a * 0.46;
  const legAngle = 0.035;

  const armMatrix = (side) => new THREE.Matrix4()
    .makeTranslation(side * armPivot.x, armPivot.y, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(side * armAngle));
  const legMatrix = (side) => new THREE.Matrix4()
    .makeTranslation(side * legPivotX, H * 0.53, 0)
    .multiply(new THREE.Matrix4().makeRotationZ(-side * legAngle))
    .multiply(new THREE.Matrix4().makeTranslation(0, -H * 0.53, 0));

  const ankleWorld = new THREE.Vector3(0, H * 0.055, 0).applyMatrix4(legMatrix(1));
  const fw = H * 0.028 * (F ? 0.92 : 1); // foot half-width
  const footSections = (side) => [
    { t: -H * 0.048, a: fw * 0.72, b: H * 0.024, n: 2.5, ox: side * ankleWorld.x, oy: H * 0.026 },
    { t: -H * 0.015, a: fw * 0.85, b: H * 0.030, n: 2.5, ox: side * ankleWorld.x, oy: H * 0.031 },
    { t: H * 0.030, a: fw * 0.88, b: H * 0.021, n: 2.6, ox: side * ankleWorld.x, oy: H * 0.022 },
    { t: H * 0.072, a: fw, b: H * 0.013, n: 2.7, ox: side * ankleWorld.x, oy: H * 0.014 },
    { t: H * 0.10, a: fw * 0.78, b: H * 0.008, n: 2.5, ox: side * ankleWorld.x, oy: H * 0.009 },
  ];

  // Every anchor sits on the surface the mesh is actually lofted from
  // (mirrored sides use negative local x, like pantorrilla). Three families:
  // circumference sites, skinfold sites (each at its anatomical caliper
  // location so users learn where the pinch is taken), and the bone-breadth
  // sites: wrist (bi-styloid), elbow (humeral) and knee (femoral).
  const anchors = {
    // circumferences
    brazo: new THREE.Vector3(rB.a * 1.02, -H * 0.13, 0).applyMatrix4(armMatrix(1)),
    brazoContraido: new THREE.Vector3(rB.a * delt * 1.02, -H * 0.045, 0).applyMatrix4(armMatrix(1)),
    cintura: new THREE.Vector3(-S.waist.a, H * 0.64, 0),
    abdomen: new THREE.Vector3(S.abd.a * 0.98, H * 0.60, zAbd * 0.5),
    cadera: new THREE.Vector3(-S.hip.a, H * 0.53, zHip * 0.5),
    musloSuperior: new THREE.Vector3(S.thighUp.a, H * 0.45, 0).applyMatrix4(legMatrix(1)),
    musloInferior: new THREE.Vector3(-S.thighLow.a, H * 0.33, 0).applyMatrix4(legMatrix(-1)),
    pantorrilla: new THREE.Vector3(-S.calf.a, H * 0.215, 0).applyMatrix4(legMatrix(-1)),
    // skinfolds (caliper sites)
    tricep: new THREE.Vector3(rB.a * 0.35, -H * 0.13, -rB.b * 0.95).applyMatrix4(armMatrix(1)),
    bicep: new THREE.Vector3(-rB.a * 0.35, -H * 0.13, rB.b * 0.95).applyMatrix4(armMatrix(-1)),
    subescapular: new THREE.Vector3(-S.ub.a * 0.55, H * 0.70, -S.ub.b * 0.9),
    crestaIliaca: new THREE.Vector3(S.hip.a * 0.95, H * 0.565, 0),
    supraespinal: new THREE.Vector3(S.abd.a * 0.75, H * 0.585, S.abd.b * 0.55 + zAbd * 0.4),
    abdominal: new THREE.Vector3(S.abd.a * 0.3, H * 0.60, S.abd.b * 0.95 + zAbd * 0.6),
    muslo: new THREE.Vector3(0, H * 0.40, S.thighUp.b * 0.95).applyMatrix4(legMatrix(1)),
    // bone breadths
    bioestiloideo: new THREE.Vector3(wrA * 1.1, -H * 0.345, 0).applyMatrix4(armMatrix(1)),
    humeral: new THREE.Vector3(-rB.a * 0.86, -H * 0.185, 0).applyMatrix4(armMatrix(-1)),
    femoral: new THREE.Vector3(S.knee.a * 1.05, H * 0.29, 0).applyMatrix4(legMatrix(1)),
  };

  return { H, torso, armSections, legSections, footSections, armMatrix, legMatrix, anchors };
}

/* ---------------- fixed-topology loft ---------------- */
// A loft is `rings` superellipse cross-sections of `radial` vertices each,
// plus two cap vertices. The index buffer never changes, only vertex
// positions do — which is what makes GPU morph-target crossfades possible.
class Loft {
  constructor(rings, radial) {
    this.rings = rings; this.radial = radial;
    this.count = rings * radial + 2;
    const idx = [];
    for (let i = 0; i < rings - 1; i++) {
      for (let j = 0; j < radial; j++) {
        const a = i * radial + j, b = i * radial + (j + 1) % radial;
        const c = (i + 1) * radial + (j + 1) % radial, d = (i + 1) * radial + j;
        idx.push(a, d, c, a, c, b);
      }
    }
    const bot = rings * radial, top = bot + 1;
    for (let j = 0; j < radial; j++) idx.push(bot, j, (j + 1) % radial);
    for (let j = 0; j < radial; j++) {
      idx.push(top, (rings - 1) * radial + (j + 1) % radial, (rings - 1) * radial + j);
    }
    this.index = new (this.count > 65535 ? Uint32Array : Uint16Array)(idx.length);
    this.index.set(idx);
  }

  // Fill `out` (Float32Array) from control sections. axis 'y': rings lie in
  // XZ planes stacked along y (torso, limbs); axis 'z': rings lie in XY
  // planes stacked along z (feet). capLo/capHi round off the two ends.
  fill(out, controls, axis, capLo, capHi, matrix) {
    const ts = controls.map((c) => c.t);
    const fA = spline(ts, controls.map((c) => c.a));
    const fB = spline(ts, controls.map((c) => c.b));
    const fN = spline(ts, controls.map((c) => c.n));
    const fOx = spline(ts, controls.map((c) => c.ox));
    const fOy = spline(ts, controls.map((c) => c.oy));
    const t0 = ts[0], t1 = ts[ts.length - 1];
    const { rings, radial } = this;
    let p = 0;
    for (let i = 0; i < rings; i++) {
      const t = lerp(t0, t1, i / (rings - 1));
      const a = Math.max(0.001, fA(t)), b = Math.max(0.001, fB(t));
      const n = clamp(fN(t), 1.6, 4), ox = fOx(t), oy = fOy(t);
      for (let j = 0; j < radial; j++) {
        const [cx, cy] = superPoint((j / radial) * Math.PI * 2, n);
        if (axis === 'y') {
          out[p++] = ox + a * cx; out[p++] = t; out[p++] = oy + b * cy;
        } else {
          out[p++] = ox + a * cx; out[p++] = oy + b * cy; out[p++] = t;
        }
      }
    }
    if (axis === 'y') {
      out[p++] = fOx(t0); out[p++] = t0 - capLo; out[p++] = fOy(t0);
      out[p++] = fOx(t1); out[p++] = t1 + capHi; out[p++] = fOy(t1);
    } else {
      out[p++] = fOx(t0); out[p++] = fOy(t0); out[p++] = t0 - capLo;
      out[p++] = fOx(t1); out[p++] = fOy(t1); out[p++] = t1 + capHi;
    }
    if (matrix) {
      const v = new THREE.Vector3();
      for (let k = 0; k < out.length; k += 3) {
        v.set(out[k], out[k + 1], out[k + 2]).applyMatrix4(matrix);
        out[k] = v.x; out[k + 1] = v.y; out[k + 2] = v.z;
      }
    }
  }
}

function computeNormalsInto(pos, index, out) {
  out.fill(0);
  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3();
  const cb = new THREE.Vector3(), ab = new THREE.Vector3();
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    pA.fromArray(pos, a); pB.fromArray(pos, b); pC.fromArray(pos, c);
    cb.subVectors(pC, pB); ab.subVectors(pA, pB); cb.cross(ab);
    out[a] += cb.x; out[a + 1] += cb.y; out[a + 2] += cb.z;
    out[b] += cb.x; out[b + 1] += cb.y; out[b + 2] += cb.z;
    out[c] += cb.x; out[c + 1] += cb.y; out[c + 2] += cb.z;
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1;
    out[i] /= l; out[i + 1] /= l; out[i + 2] /= l;
  }
}

/* ---------------- morphable body part ---------------- */
// `position` holds the current body; morph target 0 holds the next body.
// Animating morphTargetInfluences[0] 0→1 crossfades on the GPU (normals too).
class Part {
  constructor(loft, material) {
    this.loft = loft;
    this.scratch = new Float32Array(loft.count * 3);
    const g = new THREE.BufferGeometry();
    g.setIndex(new THREE.BufferAttribute(loft.index, 1));
    this.pos = new THREE.BufferAttribute(new Float32Array(loft.count * 3), 3);
    this.nor = new THREE.BufferAttribute(new Float32Array(loft.count * 3), 3);
    this.mPos = new THREE.BufferAttribute(new Float32Array(loft.count * 3), 3);
    this.mNor = new THREE.BufferAttribute(new Float32Array(loft.count * 3), 3);
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.morphAttributes.position = [this.mPos];
    g.morphAttributes.normal = [this.mNor];
    g.morphTargetsRelative = false;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.updateMorphTargets();
    this.mesh.morphTargetInfluences = [0];
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
  }
  _dirtyAll() {
    this.pos.needsUpdate = true; this.nor.needsUpdate = true;
    this.mPos.needsUpdate = true; this.mNor.needsUpdate = true;
  }
  setImmediate(arr) {
    this.pos.array.set(arr);
    computeNormalsInto(this.pos.array, this.loft.index, this.nor.array);
    this.mPos.array.set(this.pos.array);
    this.mNor.array.set(this.nor.array);
    this.mesh.morphTargetInfluences[0] = 0;
    this._dirtyAll();
  }
  retarget(arr) {
    this.mPos.array.set(arr);
    computeNormalsInto(this.mPos.array, this.loft.index, this.mNor.array);
    this.mPos.needsUpdate = true; this.mNor.needsUpdate = true;
  }
  setInfluence(e) { this.mesh.morphTargetInfluences[0] = e; }
  commit() {
    this.pos.array.set(this.mPos.array);
    this.nor.array.set(this.mNor.array);
    this.mesh.morphTargetInfluences[0] = 0;
    this._dirtyAll();
  }
  // Bake the currently displayed blend into `position` so a new transition
  // can start from exactly what's on screen (update arrived mid-morph).
  snapMix(e) {
    const p = this.pos.array, q = this.mPos.array;
    for (let i = 0; i < p.length; i++) p[i] = p[i] + (q[i] - p[i]) * e;
    computeNormalsInto(p, this.loft.index, this.nor.array);
    this.mesh.morphTargetInfluences[0] = 0;
    this._dirtyAll();
  }
}

/* ---------------- studio environment (inline, CSP-safe) ---------------- */
// A tiny emissive "room" run through PMREM gives the physical material its
// soft product-render look without shipping an HDRI file.
function buildEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x333338);
  const panel = (w, h, intensity, x, y, z, rx, ry) => {
    const mat = new THREE.MeshBasicMaterial();
    mat.color.setRGB(intensity, intensity, intensity);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, 0);
    scene.add(mesh);
  };
  panel(6, 6, 7, 0, 5, 0, Math.PI / 2, 0);        // big overhead softbox
  panel(3, 4, 3.5, -4, 2, 2, 0, Math.PI / 2.6);   // key, front-left
  panel(3, 4, 1.6, 4, 2, 2, 0, -Math.PI / 2.6);   // fill, front-right
  panel(4, 3, 2.2, 0, 2, -5, 0, 0);               // rim, behind
  panel(6, 6, 0.6, 0, -3, 0, -Math.PI / 2, 0);    // floor bounce
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.05).texture;
  pmrem.dispose();
  return tex;
}

/* ---------------- the viewer ---------------- */
const TRANSITION_MS = 650;

class Viewer {
  constructor() {
    this.mount = null;
    this.renderer = null;
    this.failed = false;
    this.payload = null;
    this.shapeKey = '';
    this.anim = null;
    this.anchorsFrom = {}; this.anchorsTo = {}; this.anchorsCur = {};
    this.labels = [];
    this.chipEls = new Map();
    // orbit state (theta 0 = facing the model's front)
    this.yaw = 0; this.yawT = 0;
    this.pitch = 0.05; this.pitchT = 0.05;
    this.dist = 4.4; this.distT = 4.4;
    this.targetY = 0.9;
    this.autoRotate = true;
    this.H = 1.7;
    this._raf = 0;
    this._lastT = 0;
    this._resizeObs = null;
    this._pointer = null;
    this._pinch = null;
  }

  ensureRenderer() {
    if (this.renderer || this.failed) return;
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      this.failed = true;
      return;
    }
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.setClearColor(0x000000, 0);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab';

    this.scene = new THREE.Scene();
    this.scene.environment = buildEnvironment(r);
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.05, 60);

    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(1.8, 3.2, 2.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.3; key.shadow.camera.right = 1.3;
    key.shadow.camera.top = 2.3; key.shadow.camera.bottom = -0.3;
    key.shadow.camera.near = 0.5; key.shadow.camera.far = 10;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    key.shadow.radius = 5;
    this.scene.add(key);
    this.scene.add(new THREE.HemisphereLight(0xdfe6ee, 0x9a938a, 0.5));
    const rim = new THREE.DirectionalLight(0xeef3ff, 0.9);
    rim.position.set(-2.2, 2.4, -2.8);
    this.scene.add(rim);

    // premium-mannequin material (per theme, see applyUi)
    this.material = new THREE.MeshPhysicalMaterial({
      color: 0xf1efe9, roughness: 0.62, metalness: 0,
      clearcoat: 0.06, clearcoatRoughness: 0.5,
      sheen: 0.15, sheenRoughness: 0.6, envMapIntensity: 0.85,
    });

    this.shadowCatcher = new THREE.Mesh(
      new THREE.CircleGeometry(1.0, 48),
      new THREE.ShadowMaterial({ opacity: 0.16 })
    );
    this.shadowCatcher.rotation.x = -Math.PI / 2;
    this.shadowCatcher.receiveShadow = true;
    this.scene.add(this.shadowCatcher);

    this.pedestal = new THREE.Mesh(
      new THREE.RingGeometry(0.54, 0.548, 64),
      new THREE.MeshBasicMaterial({ color: 0xcccccc, transparent: true, opacity: 0.7 })
    );
    this.pedestal.rotation.x = -Math.PI / 2;
    this.pedestal.position.y = 0.001;
    this.scene.add(this.pedestal);

    this.parts = {
      torso: new Part(new Loft(110, 48), this.material),
      armL: new Part(new Loft(48, 28), this.material),
      armR: new Part(new Loft(48, 28), this.material),
      legL: new Part(new Loft(64, 36), this.material),
      legR: new Part(new Loft(64, 36), this.material),
      footL: new Part(new Loft(26, 28), this.material),
      footR: new Part(new Loft(26, 28), this.material),
    };
    for (const k in this.parts) this.scene.add(this.parts[k].mesh);

    this._bindPointerHandlers(r.domElement);
  }

  _bindPointerHandlers(el) {
    el.addEventListener('pointerdown', (ev) => {
      this.autoRotate = false;
      el.setPointerCapture(ev.pointerId);
      if (this._pointer && this._pointer.id !== ev.pointerId) {
        this._pinch = { other: this._pointer, d0: 0, dist0: this.distT };
      } else {
        this._pointer = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
      }
      el.style.cursor = 'grabbing';
    });
    el.addEventListener('pointermove', (ev) => {
      if (this._pinch) {
        const o = this._pinch.other;
        const p = this._pointer;
        const a = ev.pointerId === o.id ? o : p;
        a.x = ev.clientX; a.y = ev.clientY;
        const d = Math.hypot(p.x - o.x, p.y - o.y);
        if (!this._pinch.d0) { this._pinch.d0 = d; this._pinch.dist0 = this.distT; }
        else if (d > 0) this.distT = clamp(this._pinch.dist0 * (this._pinch.d0 / d), this.H * 1.3, this.H * 4.5);
        return;
      }
      if (!this._pointer || ev.pointerId !== this._pointer.id) return;
      const dx = ev.clientX - this._pointer.x, dy = ev.clientY - this._pointer.y;
      this._pointer.x = ev.clientX; this._pointer.y = ev.clientY;
      this.yawT += dx * 0.008;
      this.pitchT = clamp(this.pitchT + dy * 0.005, -0.25, 0.55);
    });
    const release = (ev) => {
      if (this._pinch) this._pinch = null;
      if (this._pointer && ev.pointerId === this._pointer.id) this._pointer = null;
      el.style.cursor = 'grab';
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      this.autoRotate = false;
      this.distT = clamp(this.distT * Math.exp(ev.deltaY * 0.0012), this.H * 1.3, this.H * 4.5);
    }, { passive: false });
  }

  attach(mount) {
    this.ensureRenderer();
    this.mount = mount;
    if (this.failed) {
      const msg = document.createElement('div');
      msg.textContent = 'WebGL no disponible / WebGL unavailable';
      msg.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:600 13px -apple-system,sans-serif;opacity:.6';
      mount.appendChild(msg);
      return;
    }
    mount.appendChild(this.renderer.domElement);

    this.labelLayer = document.createElement('div');
    this.labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;overflow:hidden';
    this.labelSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.labelSvg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    this.labelLayer.appendChild(this.labelSvg);
    mount.appendChild(this.labelLayer);
    this.chipEls.clear();

    this._resizeObs = new ResizeObserver(() => this._resize());
    this._resizeObs.observe(mount);
    this._resize();

    if (this.payload) this._apply(this.payload, true);

    this._lastT = performance.now();
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      this._frame(now);
    };
    this._raf = requestAnimationFrame(loop);
  }

  detach() {
    cancelAnimationFrame(this._raf);
    this._raf = 0;
    if (this._resizeObs) { this._resizeObs.disconnect(); this._resizeObs = null; }
    this.mount = null;
  }

  _resize() {
    if (!this.mount || !this.renderer) return;
    const w = Math.max(1, this.mount.clientWidth), h = Math.max(1, this.mount.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // distT is otherwise derived from body height alone (_setShape), which
    // crops the sides on a narrow/portrait mount (mobile) since it never
    // accounts for aspect. Push the camera back to whatever distance keeps
    // the A-pose body's full width in frame too.
    if (!this._userZoomed) this.distT = Math.max(this.distT, this._minDistanceForFrame());
  }

  // Minimum camera distance so the current aspect ratio still frames the
  // whole body (height *and* A-pose width), given the fixed vertical FOV.
  _minDistanceForFrame() {
    if (!this.camera) return this.H * 2.6;
    const halfV = Math.tan((this.camera.fov * Math.PI) / 360);
    const halfH = halfV * this.camera.aspect;
    const byHeight = (this.H * 0.62) / halfV;
    const byWidth = (this.H * 0.42) / Math.max(halfH, 0.001);
    return Math.max(this.H * 1.3, byHeight, byWidth);
  }

  update(payload) {
    this.payload = payload;
    if (this.mount && this.renderer && !this.failed) this._apply(payload, false);
  }

  _apply(payload, force) {
    this._applyUi(payload.ui || {});
    const key = JSON.stringify([payload.sex, payload.measurements]);
    const shapeChanged = key !== this.shapeKey;
    if (shapeChanged || force) {
      this.shapeKey = key;
      const P = deriveShape(payload.measurements || {}, payload.sex);
      const firstBody = !this._hasBody;
      this._setShape(P, firstBody || force);
      this._hasBody = true;
    }
    this._setLabels(payload.labels || []);
  }

  _fillAll(P) {
    const { parts } = this;
    parts.torso.loft.fill(parts.torso.scratch, P.torso, 'y', P.H * 0.03, P.H * 0.004);
    const armRev = P.armSections;
    parts.armL.loft.fill(parts.armL.scratch, armRev, 'y', P.H * 0.006, P.H * 0.01, P.armMatrix(-1));
    parts.armR.loft.fill(parts.armR.scratch, armRev, 'y', P.H * 0.006, P.H * 0.01, P.armMatrix(1));
    parts.legL.loft.fill(parts.legL.scratch, P.legSections, 'y', P.H * 0.01, P.H * 0.03, P.legMatrix(-1));
    parts.legR.loft.fill(parts.legR.scratch, P.legSections, 'y', P.H * 0.01, P.H * 0.03, P.legMatrix(1));
    parts.footL.loft.fill(parts.footL.scratch, P.footSections(-1), 'z', P.H * 0.006, P.H * 0.006);
    parts.footR.loft.fill(parts.footR.scratch, P.footSections(1), 'z', P.H * 0.006, P.H * 0.006);
  }

  _setShape(P, immediate) {
    this.H = P.H;
    this.targetY = P.H * 0.53;
    if (!this._userZoomed) this.distT = Math.max(P.H * 2.6, this._minDistanceForFrame());
    this._fillAll(P);
    if (immediate) {
      for (const k in this.parts) this.parts[k].setImmediate(this.parts[k].scratch);
      this.anchorsFrom = this.anchorsTo = this.anchorsCur = P.anchors;
      this.anim = null;
      return;
    }
    // interrupt a running transition: bake what's on screen, then retarget
    if (this.anim) {
      const e = this.anim.e;
      for (const k in this.parts) this.parts[k].snapMix(e);
      const mixed = {};
      for (const key in this.anchorsTo) {
        mixed[key] = this.anchorsFrom[key]
          ? this.anchorsFrom[key].clone().lerp(this.anchorsTo[key], e)
          : this.anchorsTo[key];
      }
      this.anchorsFrom = mixed;
    } else {
      this.anchorsFrom = this.anchorsCur;
    }
    for (const k in this.parts) this.parts[k].retarget(this.parts[k].scratch);
    this.anchorsTo = P.anchors;
    this.anim = { t0: performance.now(), dur: TRANSITION_MS, e: 0 };
  }

  _applyUi(ui) {
    this.ui = ui;
    if (!this.material) return;
    this.material.color.set(ui.isDark ? 0xd8dade : 0xf1efe9);
    this.material.envMapIntensity = ui.isDark ? 0.65 : 0.85;
    if (this.shadowCatcher) this.shadowCatcher.material.opacity = ui.isDark ? 0.34 : 0.16;
    if (this.pedestal) {
      this.pedestal.material.color.set(ui.border || '#cccccc');
      this.pedestal.material.opacity = ui.isDark ? 0.5 : 0.75;
    }
  }

  _setLabels(labels) {
    this.labels = labels;
    if (!this.labelLayer) return;
    const ui = this.ui || {};
    const seen = new Set();
    for (const lb of labels) {
      seen.add(lb.key);
      let chip = this.chipEls.get(lb.key);
      if (!chip) {
        chip = { el: document.createElement('div'), line: null, dot: null, w: 0, h: 0 };
        chip.el.style.cssText = 'position:absolute;left:0;top:0;display:flex;align-items:baseline;gap:4px;padding:3px 8px;border-radius:8px;white-space:nowrap;will-change:transform';
        chip.t = document.createElement('span');
        chip.v = document.createElement('span');
        chip.d = document.createElement('span');
        chip.el.append(chip.t, chip.v, chip.d);
        chip.line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        chip.dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        chip.dot.setAttribute('r', '2.6');
        this.labelSvg.append(chip.line, chip.dot);
        this.labelLayer.appendChild(chip.el);
        this.chipEls.set(lb.key, chip);
      }
      chip.t.textContent = lb.text;
      chip.v.textContent = lb.valueText;
      chip.d.style.display = 'none'; // increment/decrement removed — chips show the reading only
      chip.t.style.cssText = `font:600 9px -apple-system,BlinkMacSystemFont,'SF Pro Text',sans-serif;letter-spacing:.02em;color:${ui.subtext || '#888'}`;
      chip.v.style.cssText = `font:700 10.5px -apple-system,BlinkMacSystemFont,'SF Pro Display',sans-serif;color:${ui.textStrong || '#111'}`;
      chip.el.style.background = ui.chipBg || 'rgba(255,255,255,.62)';
      chip.el.style.border = `1px solid ${ui.border || 'rgba(0,0,0,.08)'}`;
      chip.el.style.boxShadow = '0 2px 8px rgba(0,0,0,.06)';
      chip.el.style.backdropFilter = 'blur(3px)';
      chip.line.setAttribute('stroke', ui.line || '#aaa');
      chip.line.setAttribute('stroke-width', '1');
      chip.line.setAttribute('opacity', '0.6');
      chip.dot.setAttribute('fill', ui.line || '#aaa');
      chip.dot.setAttribute('opacity', '0.85');
      chip.w = 0; // re-measure after content change
    }
    for (const [key, chip] of this.chipEls) {
      if (!seen.has(key)) {
        chip.el.remove(); chip.line.remove(); chip.dot.remove();
        this.chipEls.delete(key);
      }
    }
  }

  setView(name) {
    this.autoRotate = false;
    const targets = { front: 0, side: Math.PI / 2, back: Math.PI };
    if (!(name in targets)) return;
    // approach the target from the nearest side of the circle
    const cur = ((this.yawT % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    let want = targets[name];
    let delta = want - cur;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    if (delta < -Math.PI) delta += 2 * Math.PI;
    this.yawT += delta;
    this.pitchT = 0.05;
  }

  _frame(now) {
    const dt = Math.min(0.05, (now - this._lastT) / 1000);
    this._lastT = now;
    if (!this.mount || !this.renderer) return;

    if (this.anim) {
      const t = clamp((now - this.anim.t0) / this.anim.dur, 0, 1);
      const e = easeInOut(t);
      this.anim.e = e;
      for (const k in this.parts) this.parts[k].setInfluence(e);
      const cur = {};
      for (const key in this.anchorsTo) {
        cur[key] = this.anchorsFrom[key]
          ? this.anchorsFrom[key].clone().lerp(this.anchorsTo[key], e)
          : this.anchorsTo[key];
      }
      this.anchorsCur = cur;
      if (t >= 1) {
        for (const k in this.parts) this.parts[k].commit();
        this.anchorsCur = this.anchorsTo;
        this.anim = null;
      }
    }

    if (this.autoRotate && !this._pointer) this.yawT += dt * 0.10;
    this.yaw = lerp(this.yaw, this.yawT, 1 - Math.exp(-dt * 10));
    this.pitch = lerp(this.pitch, this.pitchT, 1 - Math.exp(-dt * 10));
    if (Math.abs(this.dist - this.distT) > 1e-4) this._userZoomed = this._pointer != null || this._userZoomed;
    this.dist = lerp(this.dist, this.distT, 1 - Math.exp(-dt * 8));

    const cp = new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).multiplyScalar(this.dist);
    this.camera.position.set(cp.x, this.targetY + cp.y, cp.z);
    this.camera.lookAt(0, this.targetY, 0);

    this.renderer.render(this.scene, this.camera);
    this._layoutLabels();
  }

  _layoutLabels() {
    if (!this.labels.length || !this.labelLayer) return;
    const w = this.mount.clientWidth, h = this.mount.clientHeight;
    const v = new THREE.Vector3();
    const groups = { left: [], right: [] };
    for (const lb of this.labels) {
      // `anchor` lets several chips (e.g. tricep + bicep skinfolds) share one
      // body point while keeping distinct chip identities via `key`.
      const a = this.anchorsCur[lb.anchor || lb.key];
      const chip = this.chipEls.get(lb.key);
      if (!a || !chip) continue;
      v.copy(a).project(this.camera);
      const ax = (v.x * 0.5 + 0.5) * w, ay = (-v.y * 0.5 + 0.5) * h;
      if (!chip.w) { chip.w = chip.el.offsetWidth; chip.h = chip.el.offsetHeight; }
      groups[ax < w / 2 ? 'left' : 'right'].push({ chip, ax, ay, y: ay });
    }
    for (const side of ['left', 'right']) {
      const g = groups[side].sort((p, q) => p.ay - q.ay);
      const gap = 34;
      for (let i = 0; i < g.length; i++) {
        g[i].y = clamp(g[i].ay - g[i].chip.h / 2, 8, h - g[i].chip.h - 8);
        if (i > 0) g[i].y = Math.max(g[i].y, g[i - 1].y + gap);
      }
      for (let i = g.length - 2; i >= 0; i--) {
        g[i].y = Math.min(g[i].y, g[i + 1].y - gap);
      }
      for (const item of g) {
        const { chip, ax, ay } = item;
        const cx = side === 'left' ? 10 : w - 10 - chip.w;
        chip.el.style.transform = `translate3d(${cx}px, ${item.y}px, 0)`;
        const lx = side === 'left' ? cx + chip.w + 4 : cx - 4;
        chip.line.setAttribute('x1', lx);
        chip.line.setAttribute('y1', item.y + chip.h / 2);
        chip.line.setAttribute('x2', ax);
        chip.line.setAttribute('y2', ay);
        chip.dot.setAttribute('cx', ax);
        chip.dot.setAttribute('cy', ay);
      }
    }
  }
}

/* ---------------- bootstrap + public API ---------------- */
const viewer = new Viewer();

const Body3D = {
  update(payload) { viewer.update(payload); },
  setView(name) { viewer.setView(name); },
  // Explicit on/off for the idle auto-rotation (a pointer drag still pauses
  // it, like always; calling with true resumes it).
  setAutoRotate(on) { viewer.autoRotate = !!on; },
  _viewer: viewer,
};
window.Body3D = Body3D;

// The mount div is React-rendered (it appears/disappears with the Body tab),
// so poll for it instead of assuming a lifecycle hook.
setInterval(() => {
  const el = document.getElementById('body3dMount');
  if (el !== viewer.mount) {
    if (viewer.mount) viewer.detach();
    if (el) viewer.attach(el);
  } else if (el && viewer.renderer && viewer.renderer.domElement.parentElement !== el) {
    viewer.detach();
    viewer.attach(el);
  }
}, 300);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && viewer._raf) {
    cancelAnimationFrame(viewer._raf);
    viewer._raf = 0;
  } else if (!document.hidden && viewer.mount && !viewer._raf) {
    viewer._lastT = performance.now();
    const loop = (now) => { viewer._raf = requestAnimationFrame(loop); viewer._frame(now); };
    viewer._raf = requestAnimationFrame(loop);
  }
});
