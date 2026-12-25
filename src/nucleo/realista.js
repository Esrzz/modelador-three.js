// Versión detallada de cara, ojos, manos y pelo (parámetro "realismo" de las personas) y pliegues de tela.
import * as T from 'three'
import { PI, mix, lim, ss, hyp, el, cap, un, cut, rgb, mezcla } from './campo.js'
import { ruido3 } from './formas.js'

const g2 = (v, s) => Math.exp(-(v * v) / (s * s))
const segm = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = lim(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)); return hyp(px - ax - dx * t, py - ay - dy * t) }
/** Estira la grilla: triángulos chicos donde hay detalle (centro ± radio) y grandes lejos */
export const estirar = (c, r, q, tope = 2.4) => (u) => { const s = u < c ? -1 : 1, t = Math.abs(u - c) - r; if (t <= 0) return u; const t1 = (tope - 1) / (2 * q); return c + s * (r + (t < t1 ? t + q * t * t : t1 + q * t1 * t1 + tope * (t - t1))) }

export function caraReal(P, craneo) {
  const cA = P.caraAncho, eS = 0.0128 * P.ojos, eX = 0.0325 * P.separacion, eY = 0.0135, eZ = 0.0665, mj = P.mandibula, ed = P.edad, bw = 0.0245 * P.boca, nA = P.narizAncho, nz = 0.017 * P.nariz
  const yb = (a) => -0.0515 + P.sonrisa * 13 * Math.min(a, 0.03) ** 2 - 0.0009 * g2(a, 0.004)
  const labS = (a) => (0.0052 + 0.0042 * P.labios) * Math.pow(Math.max(0, 1 - (a / bw) ** 2), 0.62) * (1 - 0.2 * g2(a, 0.0035)) + 1e-5, labI = (a) => (0.0062 + 0.0052 * P.labios) * Math.pow(Math.max(0, 1 - (a / bw) ** 2), 0.55) + 1e-5
  /** Párpados: qué tan arriba (+) o abajo (-) del borde de la abertura está el punto */
  const abre = (a, y) => { const ex = (a - eX) / (eS * 1.16), q = Math.max(0, 1 - ex * ex), Y = y - eY - ex * 0.0008 * 1.2; return { q, up: Y - eS * (0.35 - 0.12 * Math.max(0, P.ceno)) * Math.pow(q, 0.72), lo: Y + eS * 0.41 * Math.pow(q, 0.85), ex } }
  const oreja = (a, y, z) => {
    const q = P.orejas, X = a - 0.0705 * mix(1, cA, 0.4) - 0.008 * ss(0.0, -0.03, z), u = (z + 0.006 + (y - 0.002) * 0.22) / q, v = (y - 0.002) / q
    if (hyp(X, u, v) > 0.06) return 0.03
    const an = hyp(u / 0.0165, v / 0.0305), giro = Math.atan2(v / 0.0305, u / 0.0165)
    let d = Math.max(Math.abs(X - 0.004) - 0.0022, (an - 0.93) * 0.0165) // base
    d = un(d, hyp((an - 0.93) * 0.017, X - 0.0085) - mix(0.0036, 0.0022, ss(-0.4, -1.6, v / 0.0305)), 0.004) // hélix
    d = un(d, hyp((an - 0.56) * 0.016, X - 0.0065) - 0.0024 * ss(0.95, 0.2, Math.cos(giro)), 0.0035) // antihélix
    d = un(d, el(X, v, u, 0.0055, -0.0265, 0.004, 0.0042, 0.0085, 0.0075), 0.004) // lóbulo
    d = cut(d, el(X, v, u, 0.0085, -0.004, 0.0045, 0.0065, 0.0105, 0.0068), 0.003) // concha
    return un(d, el(X, v, u, 0.0065, -0.004, 0.0135, 0.0035, 0.0055, 0.0032), 0.003) // trago
  }
  const f = (x, y, z) => {
    const a = Math.abs(x); let d = craneo(x, y, z); if (d > 0.05 || (z < 0.0 && a < 0.05)) return d
    if (z > 0.0) {
      d = cut(d, el(a, y, z, 0.083, 0.032, 0.05, 0.016, 0.026, 0.024), 0.03) // sien
      d = un(d, cap(a, y, z, 0.034 * cA, -0.017, 0.062, 0.011, 0.061 * cA, -0.004, 0.032, 0.008), 0.024) // pómulo
      d = un(d, el(a, y, z, 0.032 * cA, -0.04, 0.05, 0.02, 0.022, 0.018), 0.03) // mejilla
      d = un(d, el(a, y, z, 0.006 * P.menton, -0.086 - 0.006 * (P.menton - 1), 0.0735, 0.0135 * P.menton, 0.0115 * P.menton, 0.0125 * P.menton), 0.022) // mentón
      d = un(d, cap(a, y, z, 0.0475 * cA * mj, -0.05, 0.012, 0.0115, 0.024 * mj, -0.081, 0.054, 0.011), 0.022) // borde de la mandíbula
      d = un(d, cap(a, y, z, 0.009, 0.031, 0.0835, 0.0065, 0.044, 0.0325, 0.0665, 0.0068), 0.02) // arco de la ceja
      d = cut(d, el(a, y, z, eX - 0.002, eY + 0.001, 0.0945, 0.0205, 0.0125, 0.0165), 0.017) // cuenca
      d = un(d, cap(a, y, z, 0, 0.024, 0.081, 0.0062, 0, -0.0125, 0.0835 + nz * 0.82, 0.0068 * mix(1, nA, 0.5)), 0.013) // puente
      d = un(d, el(a, y, z, 0, 0.0045, 0.0845 + nz * 0.32, 0.0062, 0.009, 0.0058), 0.008)
      d = un(d, el(a, y, z, 0, -0.0192, 0.0845 + nz * 0.9, 0.0082 * mix(1, nA, 0.7), 0.0074, 0.0078), 0.009) // punta
      d = un(d, el(a, y, z, 0.0118 * nA, -0.0225, 0.0835 + nz * 0.32, 0.0056 * nA, 0.0064, 0.0088), 0.0065) // aleta
      d = un(d, cap(a, y, z, 0, -0.026, 0.083 + nz * 0.7, 0.0028, 0, -0.03, 0.084, 0.0034), 0.005) // columela
      d = cut(d, el(a, y, z, 0.0062 * nA, -0.0288, 0.083 + nz * 0.48, 0.0031 * nA, 0.0042, 0.0058), 0.0025) // orificio
      d += 0.0011 * g2(segm(a, y, 0.0165 * nA, -0.0165, 0.0175 * nA, -0.026), 0.0022) * ss(0.07, 0.08, z)
      d = un(d, el(a, y, z, 0, -0.051, 0.0655, 0.029, 0.026, 0.0262), 0.02) // hocico
    }
    if (z > 0.045) {
      d = un(d, hyp(a - eX, y - eY, z - eZ) - eS * 1.17, 0.0065)
      const m = yb(a), en = ss(bw + 0.003, bw - 0.003, a), s = y - m, U = labS(a), L = labI(a)
      if (s > 0) d -= 0.0032 * mix(0.7, 1.25, P.labios) * Math.pow(Math.max(0, Math.sin(PI * lim(s / (U * 1.25)))), 0.8) * en * mix(0.35, 1, ss(bw, bw * 0.4, a)); else d -= 0.0042 * mix(0.7, 1.25, P.labios) * Math.pow(Math.max(0, Math.sin(PI * lim(-s / (L * 1.2)))), 0.75) * en * mix(0.3, 1, ss(bw, bw * 0.35, a))
      d -= 0.0007 * g2(s - U * 1.02, 0.0011) * en // reborde del labio
      d += 0.0036 * g2(s, 0.00115) * en + 0.0022 * g2(hyp(a - bw - 0.0005, (y - yb(bw)) * 1.0), 0.0036)
      d += 0.0011 * g2(a, 0.0024) * ss(m + U * 0.9, m + U * 1.4, y) * ss(-0.031, -0.036, y) // filtrum
      d += 0.0026 * g2(y + 0.069, 0.0055) * g2(a, 0.018) // surco del mentón
      d += (0.0007 + 0.0016 * ed) * g2(segm(a, y, 0.0185 * nA, -0.0215, 0.0335, -0.05) , 0.0036) // surco de la sonrisa
      const o = abre(a, y), cerca = ss(1.45, 0.75, Math.abs(o.ex))
      d += 0.0012 * g2(o.up - 0.0034, 0.0011) * cerca + (0.0005 + 0.0009 * ed) * g2(o.lo + 0.0062, 0.0022) * cerca // pliegues del párpado y ojera
      d = cut(d, Math.max(o.up, -o.lo, eS * 0.72 - hyp(a - eX, y - eY, z - eZ), eZ + eS * 0.2 - z, Math.abs(a - eX) - eS * 1.16), 0.0009)
      if (ed > 0) { d += 0.0009 * ed * ss(0.048, 0.056, y) * ss(0.045, 0.02, a) * (g2(((y * 1000 + 3 * Math.sin(x * 70)) % 9.5) - 4.7, 1.3)); d += 0.0008 * ed * g2(a - 0.0062 - (y - 0.03) * 0.1, 0.0013) * g2(y - 0.034, 0.008); for (const k of [-0.5, 0, 0.5]) d += 0.0007 * ed * g2(segm(a, y, eX + 0.018, eY + k * 0.004, eX + 0.029, eY + k * 0.02), 0.0009) }
    }
    if (z > 0) d += 0.0006 * (ruido3(x * 55 + 20, y * 55 + 20, z * 55 + 20) - 0.5) + 0.0011 * (ruido3(x * 24 + 20, y * 24 + 20, z * 24 + 20) - 0.5)
    return a > 0.05 && z < 0.03 ? un(d, oreja(a, y, z), 0.006) : d
  }
  const cP = rgb(P.piel), cL = mezcla(rgb(P.labio), cP, 0.38), rojo = [cP[0] * 1.03, cP[1] * 0.68, cP[2] * 0.62], palo = [cP[0] * 1.03, cP[1] * 1.06, cP[2] * 1.02], osc = [cP[0] * 0.62, cP[1] * 0.5, cP[2] * 0.5], barba = mezcla(rgb(P.pelo), [0.12, 0.12, 0.13], 0.4), linPelo = P.peinado === 'pelado' ? null : lineaPelo
  const color = (x, y, z, N) => {
    const a = Math.abs(x), m = yb(a), G = (X, Y, Z, r) => Math.exp(-((a - X) ** 2 + (y - Y) ** 2 + (z - Z) ** 2) / (r * r)), r1 = ruido3(x * 60 + 9, y * 60 + 9, z * 60 + 9), r2 = ruido3(x * 230 + 9, y * 230 + 9, z * 230 + 9), r3 = ruido3(x * 520 + 9, y * 520 + 9, z * 520 + 9)
    let k = mezcla(cP, palo, 0.6 * G(0, 0.065, 0.085, 0.045))
    k = mezcla(k, rojo, lim(0.42 * G(0.036, -0.02, 0.075, 0.024) + 0.5 * G(0, -0.02, 0.102, 0.014) + 0.35 * G(0.014, -0.023, 0.09, 0.008) + 0.55 * ss(0.071, 0.08, a) * ss(0.045, 0.03, Math.abs(y)) + 0.2 * G(0, -0.09, 0.08, 0.018) + 0.22 * (r1 - 0.45)))
    const o = abre(a, y), cer = ss(1.5, 0.8, Math.abs(o.ex)) * ss(0.05, 0.06, z)
    k = mezcla(k, osc, lim(0.42 * g2(o.lo + 0.0055, 0.004) * cer + 0.25 * g2(o.up - 0.0035, 0.0018) * cer + 0.55 * (g2(o.up, 0.0011) + 0.5 * g2(o.lo, 0.0008)) * cer * ss(0, 0.05, o.q)))
    if (P.sombraBarba > 0) { const zona = ss(-0.022, -0.045, y) * ss(0.074, 0.055, a) * ss(-0.004, 0.02, z) * (1 - 0.75 * G(0.036, -0.036, 0.066, 0.014)) * (1 - ss(0.0, 0.004, labS(a) * 1.2 - (y - m)) * ss(bw + 0.002, bw - 0.002, a) * ss(-labI(a) * 1.25, -labI(a) * 0.9, y - m)); const pat = ss(0.074, 0.066, a) * ss(0.058, 0.064, a) * ss(0.02, -0.02, y) * ss(-0.05, -0.02, y) * ss(0.0, 0.012, z); k = mezcla(k, barba, P.sombraBarba * lim(zona + 0.7 * pat) * (0.5 + 0.55 * r3 + 0.2 * r2)) }
    const s = y - m, U = labS(a), L = labI(a), lab = (s > 0 ? ss(U * 1.12, U * 0.86, s) : ss(L * 1.12, L * 0.86, -s)) * ss(bw + 0.001, bw - 0.0025, a) * ss(0.06, 0.07, z)
    k = mezcla(k, s > 0 ? [cL[0] * 0.84, cL[1] * 0.78, cL[2] * 0.78] : cL, lab * 0.8 * (0.85 + 0.3 * (r2 - 0.5)))
    k = mezcla(k, [0.07, 0.018, 0.016], 0.85 * g2(s, 0.0009) * ss(bw + 0.001, bw - 0.002, a) * ss(0.06, 0.07, z)); k = mezcla(k, [0.05, 0.015, 0.012], 0.85 * lim(1.3 * Math.exp(-(((a - 0.0062 * nA) / (0.0034 * nA)) ** 2 + ((y + 0.0288) / 0.0034) ** 2)) * ss(0.4, -0.2, N.y)) * ss(0.08, 0.086, z))
    if (linPelo) k = mezcla(k, rgb(P.pelo), 0.75 * ss(-0.004, 0.005, y - linPelo(a, z) + 0.003 * (r2 - 0.5)))
    if (r3 > 0.86 && r1 > 0.5) k = mezcla(k, osc, 0.22 * (r3 - 0.86) * 7)
    const q = 1 + 0.1 * (r2 - 0.5) + 0.07 * (r3 - 0.5); let oc = 0; for (const e of [0.004, 0.011]) oc += lim(f(x + N.x * e, y + N.y * e, z + N.z * e) / e) / 2; const w = q * mix(0.5, 1, lim(oc)); return [k[0] * w, k[1] * w * mix(0.93, 1, oc), k[2] * w * mix(0.93, 1, oc)]
  }
  return { f, color, eS, eX, eY, eZ, abre, bw, yb }
}
export const lineaPelo = (a, z) => { const fr = 0.093 - 1.7 * a * a - 0.004 * g2(a - 0.03, 0.01); let l = mix(-0.004, fr, ss(0.018, 0.05, z)); l = mix(0.034, l, ss(0.006, 0.016, z)); return mix(-0.052, l, ss(-0.036, -0.022, z)) }

/** Ojo con fibras en el iris, limbo oscuro y venitas; todo por vértice */
export function ojoReal(r, iris) {
  const nr = 46, ns = 72, pos = [], col = [], idx = [], ir = rgb(iris), osc = mezcla(ir, [0, 0, 0], 0.72), cla = mezcla(ir, [0.9, 0.75, 0.45], 0.3)
  for (let i = 0; i <= nr; i++) { const t = i / nr, th = t < 0.6 ? (t / 0.6) * 0.56 : 0.56 + ((t - 0.6) / 0.4) * 1.5; for (let j = 0; j <= ns; j++) {
    const p = (j / ns) * 2 * PI, s = Math.sin(th), R = r * (1 + 0.045 * ss(0.5, 0.1, th)); pos.push(R * s * Math.cos(p), R * s * Math.sin(p), R * Math.cos(th))
    let c; if (th < 0.17) c = [0.003, 0.003, 0.004]; else if (th < 0.5) { const u = (th - 0.17) / 0.33, fi = ruido3(Math.cos(p) * 13 + 20, Math.sin(p) * 13 + 20, u * 1.3) * 0.65 + ruido3(Math.cos(p) * 32 + 40, Math.sin(p) * 32 + 40, u * 2) * 0.45; c = mezcla(osc, mezcla(ir, cla, ss(0.5, 0.1, u)), lim(fi * 1.5 - 0.15)); c = mezcla(c, osc, 0.9 * ss(0.72, 1, u)); c = mezcla(c, [0.003, 0.003, 0.004], ss(0.12, 0, u)) } else { const v = ruido3(Math.cos(p) * 9 + 30, Math.sin(p) * 9 + 30, th * 3), la = Math.abs(Math.cos(p)) * ss(0.55, 1.2, th); c = mezcla([0.7, 0.67, 0.63], [0.62, 0.3, 0.25], la * (0.35 + 0.5 * ss(0.62, 0.7, v))); c = mezcla(osc, c, ss(0.5, 0.56, th)) }
    const sh = mix(1, 0.42, ss(0.12, 0.62, s * Math.sin(p))) * mix(1, 0.72, ss(-0.25, -0.5, s * Math.sin(p))); col.push(c[0] * sh, c[1] * sh, c[2] * sh) } }
  for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++) { const a = i * (ns + 1) + j, b = a + ns + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}

/** Pelos sueltos: cada uno es { p, d, caida, l, r } y se afina hacia la punta */
export function hebras(L, tramos = 3) {
  const pos = [], nor = [], idx = [], d = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3(), q = new T.Vector3()
  for (const h of L) { const b = pos.length / 3; q.set(...h.p); d.set(...h.d).normalize(); const ca = h.caida || [0, 0, 0]; for (let i = 0; i <= tramos; i++) { u.set(d.y, -d.x, 0.13).cross(d).normalize(); w.crossVectors(d, u); const r = h.r * (1 - 0.92 * (i / tramos) ** 1.5); for (let k = 0; k < 3; k++) { const a = (k / 3) * 2 * PI, x = Math.cos(a), y = Math.sin(a), n = [u.x * x + w.x * y, u.y * x + w.y * y, u.z * x + w.z * y]; pos.push(q.x + n[0] * r, q.y + n[1] * r, q.z + n[2] * r); nor.push(...n) } q.addScaledVector(d, h.l / tramos); d.x += ca[0] / tramos; d.y += ca[1] / tramos; d.z += ca[2] / tramos; d.normalize() }
    for (let i = 0; i < tramos; i++) for (let k = 0; k < 3; k++) { const a = b + i * 3 + k, c = b + i * 3 + ((k + 1) % 3); idx.push(a, c, a + 3, c, c + 3, a + 3) } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g
}
/** Azar que se repite siempre igual */
export const dado = (s = 1) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }

/** Mano con falanges, nudillos y uñas. Mismos ejes que la simple: dedos hacia -y, palma hacia -x, pulgar hacia +z */
export function manoReal(P) {
  const D = []
  for (let i = 0; i < 4; i++) { const q = (i - 1.5) * 0.0196, L = [0.058, 0.076, 0.07, 0.064][3 - i] * (i === 3 ? 1 : 1), r = [0.0078, 0.0084, 0.0087, 0.0085][i], an = [0.2, 0.52, 0.72], fr = [0.45, 0.3, 0.25]; let p = [0.001, -0.084 - (i === 0 ? -0.006 : i === 3 ? -0.002 : 0), q]; const S = [], ab = (i - 1.6) * 0.05
    for (let k = 0; k < 3; k++) { const l = L * fr[k] * 1.08, a = an[k] + (3 - i) * 0.05, e = [p[0] - Math.sin(a) * l, p[1] - Math.cos(a) * l, p[2] + ab * l]; S.push([p, e, r * (1 - 0.09 * k), r * (0.93 - 0.1 * k), a]); p = e } D.push(S) }
  const pul = [[[-0.004, -0.03, 0.027], [-0.012, -0.057, 0.047], 0.0125, 0.0105, 0.35], [[-0.012, -0.057, 0.047], [-0.019, -0.084, 0.056], 0.0102, 0.0092, 0.35], [[-0.019, -0.084, 0.056], [-0.026, -0.105, 0.058], 0.0094, 0.0076, 0.4]]
  const uña = (x, y, z, s, esc) => { const [, b, , r, a] = s, c = Math.cos(a), t = Math.sin(a), X = x - b[0], Y = y - b[1], Z = z - b[2], n = X * c - Y * t, l = X * t + Y * c; return { n, l: l - r * 0.05, Z, r: r * esc } }
  const f = (x, y, z) => {
    let d = el(x, y, z, 0.001, -0.052, 0, 0.0135, 0.046, 0.0385); d = un(d, cap(x, y, z, 0, 0.014, 0, 0.0245, 0, -0.018, 0, 0.0195), 0.028)
    d = un(d, cap(x, y, z, -0.005, -0.028, 0.02, 0.0135, -0.007, -0.05, 0.028, 0.0125), 0.014); d = un(d, cap(x, y, z, -0.005, -0.03, -0.022, 0.0105, -0.004, -0.066, -0.027, 0.0095), 0.012)
    d = cut(d, el(x, y, z, -0.021, -0.058, 0, 0.01, 0.022, 0.018), 0.012)
    for (const S of D) { let e = 1; S.forEach(([a, b, r0, r1], k) => { e = un(e, cap(x, y, z, a[0], a[1], a[2], r0, b[0], b[1], b[2], r1), 0.003); if (k) e = un(e, hyp(x - a[0], y - a[1], z - a[2]) - r0 * 1.0, 0.003) }); d = un(d, e, e < d ? 0.007 : 0.006); const a = S[0][0]; d = un(d, el(x, y, z, a[0] + 0.0055, a[1] + 0.002, a[2], 0.0062, 0.0088, 0.0068), 0.006); d -= 0.0009 * g2(z - a[2] * mix(0.55, 1, lim(-y / 0.08)), 0.0018) * ss(-0.085, -0.07, y) * ss(-0.025, -0.045, y) * ss(0.004, 0.01, x) }
    let e = 1; pul.forEach(([a, b, r0, r1]) => { e = un(e, cap(x, y, z, a[0], a[1], a[2], r0, b[0], b[1], b[2], r1), 0.005) }); d = un(d, e, 0.014)
    for (const S of [...D, pul]) for (let k = 1; k < 3; k++) { const a = S[k][0], q = hyp(x - a[0], y - a[1], z - a[2]); if (q < 0.014 && x > a[0]) d += 0.0005 * Math.abs(Math.sin((y - a[1]) * 1500)) * g2(y - a[1], 0.0035) } // arrugas del nudillo
    for (const S of D) { const u = uña(x, y, z, S[2], 1), v = Math.max(hyp(u.l / 1.15, u.Z / 0.8) - u.r * 0.86, Math.abs(u.n - u.r * 0.86 + u.Z * u.Z * 42) - 0.0011); d = Math.min(d + 0.0007 * g2(hyp(u.l / 1.15, u.Z / 0.8) - u.r * 0.95, 0.0007) * ss(0, u.r * 0.5, u.n), v) }
    { const [a, b, , r] = pul[2], t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = hyp(...t), n = [0.62, -0.12, 0.775], X = x - b[0], Y = y - b[1], Z = z - b[2], L = (X * t[0] + Y * t[1] + Z * t[2]) / l, h = X * n[0] + Y * n[1] + Z * n[2], w2 = Math.sqrt(Math.max(0, X * X + Y * Y + Z * Z - L * L - h * h)), q = hyp((L - 0.0006) / 1.2, w2 / 0.85) - r * 0.86; d = Math.min(d + 0.0006 * g2(q - r * 0.08, 0.0007) * ss(0, r * 0.5, h), Math.max(q, Math.abs(h - r * 0.88 + w2 * w2 * 40) - 0.0011)) }
    return d
  }
  const cP = rgb(P.piel), rojo = [cP[0] * 1.0, cP[1] * 0.68, cP[2] * 0.62], un1 = mezcla(cP, [0.82, 0.55, 0.5], 0.45)
  const color = (x, y, z, N) => {
    const r1 = ruido3(x * 80 + 9, y * 80 + 9, z * 80 + 9), r2 = ruido3(x * 330 + 9, y * 330 + 9, z * 330 + 9); let k = mezcla(cP, rojo, lim(0.12 + 0.35 * (r1 - 0.4) + 0.3 * ss(0, -0.6, N.x)))
    for (const S of [...D, pul]) for (let j = 0; j < 3; j++) { const a = S[j][0]; k = mezcla(k, rojo, 0.55 * Math.exp(-(((x - a[0] - 0.006) ** 2 + (y - a[1]) ** 2 + (z - a[2]) ** 2) / 0.00005))) }
    for (const S of D) { const u = uña(x, y, z, S[2], 1), q = hyp(u.l / 1.15, u.Z / 0.8) / (u.r * 0.86); if (u.n > u.r * 0.55 && q < 1.02) k = mezcla(un1, [0.8, 0.74, 0.66], ss(-0.55, -0.72, u.l / u.r) ) }
    let oc = 0; for (const e of [0.002, 0.006]) oc += lim(f(x + N.x * e, y + N.y * e, z + N.z * e) / e) / 2; const q = (0.96 + 0.1 * r2) * mix(0.45, 1, oc); return [k[0] * q, k[1] * q * mix(0.88, 1, oc), k[2] * q * mix(0.86, 1, oc)]
  }
  return { f, color }
}

/** Pliegues de la tela según las articulaciones. Devuelve cuánto sobresale (metros) */
export function crearArrugas({ sx, yh, yc, cod, mun, xc, rod, tob, dir }) {
  const pl = (ph) => Math.sqrt(Math.sin(ph) ** 2 + 0.035) - 0.64, n = (x, y, z, k, s) => ruido3(x * k + s + 30, y * k + s + 30, z * k + 30)
  return (x, y, z) => {
    const a = Math.abs(x), s = x > 0 ? 0 : 7.3; let h = 0.0032 * (n(x, y, z, 11, s) - 0.5) + 0.0016 * (n(x, y, z, 27, s) - 0.5)
    const nq = n(x, y, z, 17, s) * 2.6, brazo = ss(sx - 0.03, sx + 0.02, a)
    if (brazo > 0 && y > mun[1] - 0.05) {
      const t = (a - cod[0]) * dir[0] + (y - cod[1]) * dir[1]
      h += brazo * (0.0042 * g2(t + 0.004, 0.055) * (0.55 + 0.45 * ss(-0.03, 0.03, z)) * pl(t * 92 + nq + z * 16) + 0.0026 * ss(-0.24, -0.1, t) * pl(t * 38 + z * 30 + nq * 1.2) * ss(0.23, 0.12, t) + 0.0034 * g2(t - 0.215, 0.028) * pl(t * 105 + nq))
    }
    if (y > yc) {
      const ax = a - sx + 0.03, ay = y - yh + 0.115, r = hyp(ax, ay); h += 0.0036 * g2(r - 0.03, 0.075) * pl(Math.atan2(ay, ax) * 4.4 + nq * 1.1 + z * 9)
      const w = g2(y - yc - 0.105, 0.055) * ss(sx + 0.02, sx - 0.03, a); h += w * (0.0036 * pl(Math.atan2(x, z) * 6.5 + y * 26 + nq * 1.5) + 0.003)
      h += 0.0016 * ss(yc + 0.12, yc + 0.3, y) * ss(sx, sx - 0.05, a) * pl(y * 17 + a * 24 + nq * 1.4)
    } else {
      const cx = a - 0.012, cy = y - yc + 0.105, r = hyp(cx, cy); h += 0.0027 * g2(r - 0.045, 0.06) * pl(Math.atan2(cy, cx) * 3.4 + nq * 1.1 + (z > 0 ? 0 : 2)) * ss(0, 0.04, Math.abs(z))
      const t = y - rod[1]; h += 0.0042 * g2(t + 0.01, 0.075) * (0.5 + 0.5 * ss(0.02, -0.04, z)) * pl(t * 62 + nq * 1.2 + (a - rod[0]) * 14)
      h += 0.0055 * g2(y - 0.155, 0.06) * pl(y * 74 + nq * 1.3 + (a - tob[0]) * 11 * (z > 0 ? 1 : -1)); h += 0.0022 * ss(rod[1] + 0.05, rod[1] + 0.2, y) * pl((a - xc) * 16 + y * 21 + nq * 1.3)
    }
    return h
  }
}
