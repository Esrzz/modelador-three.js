/* Mallas editables. M = { P, C, I, HI, HW, N }:
   P posiciones, C color lineal por vértice, I triángulos, HI/HW huesos y pesos (4 por vértice, opcionales), N normales.
   La pintura fina vive en una textura donde cada triángulo tiene su propio medio cuadradito (ver "celdas"). */
import * as T from 'three'
const aB64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }
const deB64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer }

/* ---------- guardar y leer (posiciones de 16 bits, color de 8, en base64) ---------- */
export function guardarMalla(M) {
  const n = M.P.length / 3, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]
  for (let i = 0; i < M.P.length; i++) { const k = i % 3; if (M.P[i] < lo[k]) lo[k] = M.P[i]; if (M.P[i] > hi[k]) hi[k] = M.P[i] }
  const tam = hi.map((v, i) => v - lo[i]), q = new Uint16Array(n * 3), c = new Uint8Array(n * 3)
  for (let i = 0; i < n * 3; i++) { q[i] = Math.round(((M.P[i] - lo[i % 3]) / (tam[i % 3] || 1)) * 65535); c[i] = Math.round(Math.sqrt(Math.min(1, Math.max(0, M.C[i]))) * 255) }
  const d = { n, min: lo, tam, pos: aB64(q), col: aB64(c), idx: aB64(new Uint32Array(M.I)) }
  if (M.HI && !M.pesosAuto) { d.hi = aB64(new Uint8Array(M.HI)); d.hw = aB64(Uint8Array.from(M.HW, (v) => Math.round(v * 255))) }
  return d
}
export function leerMalla(d) {
  const q = new Uint16Array(deB64(d.pos)), c = new Uint8Array(deB64(d.col)), P = new Float32Array(d.n * 3), C = new Float32Array(d.n * 3)
  for (let i = 0; i < d.n * 3; i++) { P[i] = d.min[i % 3] + (q[i] / 65535) * d.tam[i % 3]; C[i] = (c[i] / 255) ** 2 }
  const M = { P, C, I: new Uint32Array(deB64(d.idx)), HI: null, HW: null }
  if (d.hi) { M.HI = new Uint16Array(new Uint8Array(deB64(d.hi))); M.HW = Float32Array.from(new Uint8Array(deB64(d.hw)), (v) => v / 255); for (let i = 0; i < d.n; i++) { let s = 0; for (let j = 0; j < 4; j++) s += M.HW[i * 4 + j]; for (let j = 0; j < 4; j++) M.HW[i * 4 + j] /= s || 1 } }
  normales(M); return M
}

/* ---------- vecinos y normales ---------- */
/** Por vértice, los otros dos vértices de cada triángulo que lo toca (v) y el triángulo (t) */
export function vecinos(M) {
  const n = M.P.length / 3, I = M.I, c = new Uint32Array(n + 1); for (let i = 0; i < I.length; i++) c[I[i] + 1]++; for (let i = 0; i < n; i++) c[i + 1] += c[i]
  const v = new Uint32Array(I.length * 2), t = new Uint32Array(I.length), k = c.slice()
  for (let i = 0; i < I.length; i += 3) for (let j = 0; j < 3; j++) { const a = I[i + j], q = k[a]++; v[q * 2] = I[i + ((j + 1) % 3)]; v[q * 2 + 1] = I[i + ((j + 2) % 3)]; t[q] = i / 3 }
  return (M.V = { c, v, t })
}
export function normales(M) {
  const { P, I } = M, N = (M.N = M.N?.length === P.length ? M.N.fill(0) : new Float32Array(P.length))
  for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { N[q] += x; N[q + 1] += y; N[q + 2] += z } }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l }
}
/** Recalcula solo las normales de algunos vértices (para que el pincel no se trabe) */
export function normalesDe(M, lista) {
  const { P, N, V } = M
  for (const i of lista) { let x = 0, y = 0, z = 0; const a = i * 3; for (let q = V.c[i]; q < V.c[i + 1]; q++) { const b = V.v[q * 2] * 3, c = V.v[q * 2 + 1] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; x += uy * vz - uz * vy; y += uz * vx - ux * vz; z += ux * vy - uy * vx } const l = Math.hypot(x, y, z) || 1; N[a] = x / l; N[a + 1] = y / l; N[a + 2] = z / l }
}
export function normalTri(M, t, o = [0, 0, 0]) { const { P, I } = M, a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx; const l = Math.hypot(...o) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o }

/* ---------- malla → geometría visible ---------- */
/** sombreado: 'suave', 'bordes' (respeta los cantos vivos) o 'facetado'. lado: tamaño de la textura de pintura, si hay */
export function geometria(M, { sombreado = 'suave', lado = 0 } = {}) {
  const g = new T.BufferGeometry(); g.userData = { sombreado, lado, suelta: !!lado || sombreado !== 'suave' }
  if (!M.N || M.N.length !== M.P.length) normales(M)
  if (!g.userData.suelta) {
    g.setAttribute('position', new T.BufferAttribute(M.P, 3)); g.setAttribute('normal', new T.BufferAttribute(M.N, 3)); g.setAttribute('color', new T.BufferAttribute(M.C, 3)); g.setIndex(new T.BufferAttribute(M.I, 1))
    if (M.HI) { g.setAttribute('skinIndex', new T.BufferAttribute(M.HI, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(M.HW, 4)) }
    return g
  }
  const n = M.I.length; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * 3), 3))
  if (M.HI) { const a = new Uint16Array(n * 4), b = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { a[i * 4 + j] = M.HI[M.I[i] * 4 + j]; b[i * 4 + j] = M.HW[M.I[i] * 4 + j] } g.setAttribute('skinIndex', new T.BufferAttribute(a, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(b, 4)) }
  if (lado) g.setAttribute('uv', new T.BufferAttribute(uvCeldas(n / 3, lado), 2))
  refrescar(g, M, true); return g
}
/** Pasa los cambios de M a la geometría visible. "firme" recalcula los cantos vivos */
export function refrescar(g, M, firme = false) {
  const { suelta, sombreado, lado } = g.userData
  if (suelta) {
    const { P, N, C, I } = M, p = g.attributes.position.array, m = g.attributes.normal.array, c = g.attributes.color.array
    for (let i = 0; i < I.length; i++) { const a = I[i] * 3, b = i * 3; p[b] = P[a]; p[b + 1] = P[a + 1]; p[b + 2] = P[a + 2]; if (lado) c[b] = c[b + 1] = c[b + 2] = 1; else { c[b] = C[a]; c[b + 1] = C[a + 1]; c[b + 2] = C[a + 2] } if (sombreado === 'suave' || !firme) { m[b] = N[a]; m[b + 1] = N[a + 1]; m[b + 2] = N[a + 2] } }
    if (sombreado !== 'suave' && firme) {
      const F = new Float32Array(I.length); for (let t = 0; t < I.length / 3; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2]; F[t * 3] = uy * vz - uz * vy; F[t * 3 + 1] = uz * vx - ux * vz; F[t * 3 + 2] = ux * vy - uy * vx }
      const V = M.V || vecinos(M), lim = sombreado === 'facetado' ? 2 : 0.78
      for (let i = 0; i < I.length; i++) { const t = (i / 3 | 0) * 3, l = Math.hypot(F[t], F[t + 1], F[t + 2]) || 1; let x = F[t], y = F[t + 1], z = F[t + 2]; if (lim < 2) { x = y = z = 0; for (let q = V.c[I[i]]; q < V.c[I[i] + 1]; q++) { const u = V.t[q] * 3, k = Math.hypot(F[u], F[u + 1], F[u + 2]) || 1; if ((F[u] * F[t] + F[u + 1] * F[t + 1] + F[u + 2] * F[t + 2]) / (k * l) > lim) { x += F[u]; y += F[u + 1]; z += F[u + 2] } } } const w = Math.hypot(x, y, z) || 1; m[i * 3] = x / w; m[i * 3 + 1] = y / w; m[i * 3 + 2] = z / w }
    }
  }
  for (const k of ['position', 'normal', 'color']) g.attributes[k].needsUpdate = true
  g.boundingSphere = g.boundingBox = null
}

/* ---------- celdas: dónde vive cada triángulo en la textura ---------- */
export const ladoPara = (t) => { const k = Math.ceil(Math.sqrt(t / 2)) * 12; return k <= 1024 ? 1024 : k <= 2048 ? 2048 : 4096 }
export const celda = (t, lado) => Math.floor(lado / Math.ceil(Math.sqrt(t / 2)))
/** Esquinas de un triángulo en píxeles de la textura */
export function esquinas(t, por, s, o) { const c = t >> 1, x = (c % por) * s, y = Math.floor(c / por) * s; if (t & 1) { o[0] = x + s - 1.5; o[1] = y + s - 1.5; o[2] = x + 3.5; o[3] = y + s - 1.5; o[4] = x + s - 1.5; o[5] = y + 3.5 } else { o[0] = x + 1.5; o[1] = y + 1.5; o[2] = x + s - 3.5; o[3] = y + 1.5; o[4] = x + 1.5; o[5] = y + s - 3.5 } return o }
function uvCeldas(n, lado) { const s = celda(n, lado), por = Math.ceil(Math.sqrt(n / 2)), u = new Float32Array(n * 6), o = []; for (let t = 0; t < n; t++) { esquinas(t, por, s, o); for (let j = 0; j < 6; j++) u[t * 6 + j] = o[j] / lado } return u }
/** Recorre los píxeles de un triángulo: f(índice del píxel, b0, b1, b2) con sus coordenadas baricéntricas */
export function recorrer(t, por, s, lado, f) {
  const c = t >> 1, x0 = (c % por) * s, y0 = Math.floor(c / por) * s, k = 1 / (s - 5), im = t & 1
  for (let y = 0; y < s; y++) for (let x = im ? s - y : 0, fin = im ? s : s - y; x < fin; x++) { const b1 = im ? (s - 1 - x - 1) * k : (x - 1) * k, b2 = im ? (s - 1 - y - 1) * k : (y - 1) * k; f(((y0 + y) * lado + x0 + x) * 4, 1 - b1 - b2, b1, b2) }
}
const aS = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255
/** Textura nueva a partir de los colores por vértice */
export function pinturaDe(M, lado = ladoPara(M.I.length / 3)) { const D = new Uint8Array(lado * lado * 4).fill(255), n = M.I.length / 3, s = celda(n, lado), por = Math.ceil(Math.sqrt(n / 2)), { C, I } = M; for (let t = 0; t < n; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; recorrer(t, por, s, lado, (q, u, v, w) => { for (let j = 0; j < 3; j++) D[q + j] = aS(Math.min(1, Math.max(0, C[a + j] * u + C[b + j] * v + C[c + j] * w))) }) } return { D, lado } }
/** Después de cambiar la geometría: M.UV trae, por esquina, de qué píxel de la pintura vieja sale */
export function reempacar(M, vieja) { const n = M.I.length / 3, lado = ladoPara(n), D = new Uint8Array(lado * lado * 4).fill(255), s = celda(n, lado), por = Math.ceil(Math.sqrt(n / 2)), A = vieja.D, L = vieja.lado, U = M.UV; for (let t = 0; t < n; t++) { const o = t * 6; recorrer(t, por, s, lado, (q, u, v, w) => { const lu = Math.max(0, u), lv = Math.max(0, v), lw = Math.max(0, w), S = lu + lv + lw, x = Math.min(L - 1, Math.max(0, (U[o] * lu + U[o + 2] * lv + U[o + 4] * lw) / S | 0)), y = Math.min(L - 1, Math.max(0, (U[o + 1] * lu + U[o + 3] * lv + U[o + 5] * lw) / S | 0)), k = (y * L + x) * 4; D[q] = A[k]; D[q + 1] = A[k + 1]; D[q + 2] = A[k + 2] }) } M.UV = null; return { D, lado } }
export function marcarUV(M, lado) { const n = M.I.length / 3, s = celda(n, lado), por = Math.ceil(Math.sqrt(n / 2)), u = new Float32Array(n * 6), o = []; for (let t = 0; t < n; t++) { esquinas(t, por, s, o); u.set(o, t * 6) } M.UV = u }
export function texturaDe({ D, lado }) { const t = new T.DataTexture(D, lado, lado, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t }
export function pinturaAUrl({ D, lado }) { const c = document.createElement('canvas'); c.width = c.height = lado; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(D.buffer, D.byteOffset, D.length), lado, lado), 0, 0); return c.toDataURL('image/png') }
export const pinturaDeUrl = (url) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = i.width; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); ok({ D: new Uint8Array(g.getImageData(0, 0, i.width, i.width).data.buffer), lado: i.width }) }; i.onerror = () => mal(new Error('No pude leer la pintura')); i.src = url })

/* ---------- cambios de geometría ---------- */
const crecer = (a, n) => { const b = new a.constructor(n); b.set(a); return b }
function mezclarPesos(M, a, b, o) { const m = {}; for (const [v] of [[a], [b]]) for (let j = 0; j < 4; j++) { const w = M.HW[v * 4 + j]; if (w) m[M.HI[v * 4 + j]] = (m[M.HI[v * 4 + j]] || 0) + w / 2 } const l = Object.entries(m).sort((x, y) => y[1] - x[1]).slice(0, 4), s = l.reduce((x, y) => x + y[1], 0) || 1; for (let j = 0; j < 4; j++) { M.HI[o * 4 + j] = l[j] ? +l[j][0] : 0; M.HW[o * 4 + j] = l[j] ? l[j][1] / s : 0 } }
/** Parte los bordes más largos que "max". dentro(x,y,z) limita la zona; suave curva las superficies redondas. Devuelve si cambió algo */
export function refinar(M, max, { dentro = null, suave = true, tope = 260000, vueltas = 7 } = {}) {
  let hubo = false; const m2 = max * max
  for (let r = 0; r < vueltas; r++) {
    const { P, I, N, UV } = M, n = P.length / 3; if (n > tope) break
    const med = new Map(), pares = [], K = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a), E = new Int32Array(I.length).fill(-1); let cuenta = 0
    for (let i = 0; i < I.length; i += 3) { let q = 0; for (let j = 0; j < 3; j++) { const a = I[i + j] * 3, b = I[i + ((j + 1) % 3)] * 3, dx = P[a] - P[b], dy = P[a + 1] - P[b + 1], dz = P[a + 2] - P[b + 2]; if (dx * dx + dy * dy + dz * dz <= m2 || (dentro && !dentro((P[a] + P[b]) / 2, (P[a + 1] + P[b + 1]) / 2, (P[a + 2] + P[b + 2]) / 2))) continue; const k = K(I[i + j], I[i + ((j + 1) % 3)]); let v = med.get(k); if (v === undefined) { v = n + pares.length / 2; med.set(k, v); pares.push(I[i + j], I[i + ((j + 1) % 3)]) } E[i + j] = v; q++ } cuenta += q }
    if (!pares.length) break; hubo = true
    const nv = n + pares.length / 2; M.P = crecer(P, nv * 3); M.C = crecer(M.C, nv * 3); M.N = crecer(N, nv * 3); if (M.HI) { M.HI = crecer(M.HI, nv * 4); M.HW = crecer(M.HW, nv * 4) }
    for (let q = 0; q < pares.length; q += 2) { const a = pares[q], b = pares[q + 1], A = a * 3, B = b * 3, o = n + q / 2, O = o * 3, cur = suave && N[A] * N[B] + N[A + 1] * N[B + 1] + N[A + 2] * N[B + 2] > 0.55, d = [P[B] - P[A], P[B + 1] - P[A + 1], P[B + 2] - P[A + 2]], da = d[0] * N[A] + d[1] * N[A + 1] + d[2] * N[A + 2], db = d[0] * N[B] + d[1] * N[B + 1] + d[2] * N[B + 2], l = Math.hypot(N[A] + N[B], N[A + 1] + N[B + 1], N[A + 2] + N[B + 2]) || 1; for (let j = 0; j < 3; j++) { M.P[O + j] = (P[A + j] + P[B + j]) / 2 + (cur ? (db * N[B + j] - da * N[A + j]) * 0.125 : 0); M.C[O + j] = (M.C[A + j] + M.C[B + j]) / 2; M.N[O + j] = (N[A + j] + N[B + j]) / l } if (M.HI) mezclarPesos(M, a, b, o) }
    const J = new Uint32Array(I.length + cuenta * 3), W = UV && new Float32Array((I.length + cuenta * 3) * 2); let w = 0
    for (let i = 0; i < I.length; i += 3) {
      const v = [I[i], I[i + 1], I[i + 2], E[i], E[i + 1], E[i + 2]], x = v[3] >= 0, y = v[4] >= 0, z = v[5] >= 0, k = x + y + z
      const L = !k ? [0, 1, 2] : k === 3 ? [0, 3, 5, 3, 1, 4, 5, 4, 2, 3, 4, 5] : k === 1 ? (x ? [0, 3, 2, 3, 1, 2] : y ? [0, 1, 4, 0, 4, 2] : [0, 1, 5, 5, 1, 2]) : !x ? [0, 1, 4, 0, 4, 5, 5, 4, 2] : !y ? [0, 3, 5, 3, 1, 2, 3, 2, 5] : [0, 3, 2, 3, 4, 2, 3, 1, 4]
      if (W) { const u = [0, 1, 2].flatMap((j) => [UV[i * 2 + j * 2], UV[i * 2 + j * 2 + 1]]); for (let j = 0; j < 3; j++) { const e = (j + 1) % 3; u.push((u[j * 2] + u[e * 2]) / 2, (u[j * 2 + 1] + u[e * 2 + 1]) / 2) } L.forEach((q, j) => { W[(w + j) * 2] = u[q * 2]; W[(w + j) * 2 + 1] = u[q * 2 + 1] }) }
      for (const q of L) J[w++] = v[q]
    }
    M.I = J; if (W) M.UV = W
  }
  if (hubo) M.V = null
  return hubo
}
const agregarV = (M, lista) => { const n = M.P.length / 3, m = n + lista.length; for (const [k, t] of [['P', 3], ['C', 3], ['N', 3], ['HI', 4], ['HW', 4]]) if (M[k]) { const a = crecer(M[k], m * t); lista.forEach((v, i) => { for (let j = 0; j < t; j++) a[(n + i) * t + j] = M[k][v * t + j] }); M[k] = a } return n }
const sumarT = (M, tris, uv) => { const a = crecer(M.I, M.I.length + tris.length); a.set(tris, M.I.length); if (M.UV) { const b = crecer(M.UV, a.length * 2); b.set(uv, M.UV.length); M.UV = b } M.I = a; M.V = null }
/** Saca hacia afuera los triángulos elegidos y crea las paredes. Con achicar < 1 hace un marco */
export function extruir(M, tris, dist, achicar = 1) {
  const S = new Set(tris), dir = new Map(), K = (a, b) => a * 4194304 + b; for (const t of S) for (let j = 0; j < 3; j++) dir.set(K(M.I[t * 3 + j], M.I[t * 3 + ((j + 1) % 3)]), [t, j])
  const borde = []; for (const [, [t, j]] of dir) { const a = M.I[t * 3 + j], b = M.I[t * 3 + ((j + 1) % 3)]; if (!dir.has(K(b, a))) borde.push([a, b, t, j]) }
  const vs = [...new Set([...S].flatMap((t) => [M.I[t * 3], M.I[t * 3 + 1], M.I[t * 3 + 2]]))], enB = [...new Set(borde.flatMap(([a, b]) => [a, b]))], n0 = agregarV(M, enB), map = new Map(enB.map((v, i) => [v, n0 + i])), nor = new Map()
  for (const t of S) { const q = normalTri(M, t); for (let j = 0; j < 3; j++) { const v = M.I[t * 3 + j], o = nor.get(v) || [0, 0, 0]; nor.set(v, [o[0] + q[0], o[1] + q[1], o[2] + q[2]]) } }
  const nt = [], uv = []; for (const [a, b, t, j] of borde) { const A = map.get(a), B = map.get(b); nt.push(a, b, B, a, B, A); if (M.UV) { const o = t * 6, p = [M.UV[o + j * 2], M.UV[o + j * 2 + 1]], q = [M.UV[o + ((j + 1) % 3) * 2], M.UV[o + ((j + 1) % 3) * 2 + 1]]; uv.push(...p, ...q, ...q, ...p, ...q, ...p) } }
  for (const t of S) for (let j = 0; j < 3; j++) { const v = map.get(M.I[t * 3 + j]); if (v !== undefined) M.I[t * 3 + j] = v }
  const c = [0, 0, 0]; for (const v of vs) for (let j = 0; j < 3; j++) c[j] += M.P[v * 3 + j] / vs.length
  for (const v of vs) { const o = map.get(v) ?? v, q = nor.get(v), l = Math.hypot(...q) || 1; for (let j = 0; j < 3; j++) M.P[o * 3 + j] = c[j] + (M.P[v * 3 + j] - c[j]) * achicar + (q[j] / l) * dist }
  sumarT(M, nt, uv); normales(M); return [...S]
}
export function borrarTris(M, tris) { const S = new Set(tris), I = [], U = []; for (let t = 0; t < M.I.length / 3; t++) if (!S.has(t)) { I.push(M.I[t * 3], M.I[t * 3 + 1], M.I[t * 3 + 2]); if (M.UV) for (let j = 0; j < 6; j++) U.push(M.UV[t * 6 + j]) } M.I = new Uint32Array(I); if (M.UV) M.UV = new Float32Array(U); limpiar(M) }
export function nuevaCara(M, v) { const t = v.length === 4 ? [v[0], v[1], v[2], v[0], v[2], v[3]] : v.slice(0, 3); sumarT(M, t, new Float32Array(t.length * 2).fill(2)); normales(M) }
/** Junta varios vértices en su punto medio */
export function juntar(M, vs) { const c = [0, 0, 0], a = vs[0], S = new Set(vs); for (const v of vs) for (let j = 0; j < 3; j++) c[j] += M.P[v * 3 + j] / vs.length; M.P.set(c, a * 3); for (let i = 0; i < M.I.length; i++) if (S.has(M.I[i])) M.I[i] = a; const malos = []; for (let t = 0; t < M.I.length / 3; t++) { const [x, y, z] = [M.I[t * 3], M.I[t * 3 + 1], M.I[t * 3 + 2]]; if (x === y || y === z || x === z) malos.push(t) } borrarTris(M, malos) }
export function invertir(M, tris) { for (const t of tris) { const a = M.I[t * 3 + 1]; M.I[t * 3 + 1] = M.I[t * 3 + 2]; M.I[t * 3 + 2] = a; if (M.UV) for (let j = 0; j < 2; j++) { const u = M.UV[t * 6 + 2 + j]; M.UV[t * 6 + 2 + j] = M.UV[t * 6 + 4 + j]; M.UV[t * 6 + 4 + j] = u } } M.V = null; normales(M) }
/** Saca los vértices que no usa nadie */
export function limpiar(M) { const n = M.P.length / 3, m = new Int32Array(n).fill(-1); let k = 0; for (const v of M.I) if (m[v] < 0) m[v] = k++; for (const [q, t] of [['P', 3], ['C', 3], ['HI', 4], ['HW', 4]]) if (M[q]) { const a = new M[q].constructor(k * t); for (let i = 0; i < n; i++) if (m[i] >= 0) for (let j = 0; j < t; j++) a[m[i] * t + j] = M[q][i * t + j]; M[q] = a } M.I = M.I.map((v) => m[v]); M.V = M.N = null; normales(M) }

/* ---------- juntar un objeto en una sola malla ---------- */
/** Con huesos (indice: nombre → número) cada vértice conserva a qué hueso sigue */
export function fundir(obj, { marco = obj, indice = null } = {}) {
  obj.updateWorldMatrix(true, true)
  const inv = marco.matrixWorld.clone().invert(), v = new T.Vector3(), m4 = new T.Matrix4(), mapa = new Map(), P = [], C = [], I = [], HI = [], HW = []
  obj.traverse((o) => {
    if (!o.isMesh || o.material.userData?.soloVista || !o.visible || o.userData.ayuda) return
    const g = o.geometry, p = g.attributes.position, c = g.attributes.color, k = o.material.color || new T.Color('#fff'), piel = indice && o.isSkinnedMesh, nuevo = new Uint32Array(p.count); m4.multiplyMatrices(inv, o.matrixWorld); const dada = m4.determinant() < 0
    let hu = o; while (hu && !hu.isBone) hu = hu.parent
    const px = o.material.map && g.attributes.uv && pixeles(o.material.map), uv = g.attributes.uv, tm = o.material.map; const cm = new T.Color()
    for (let i = 0; i < p.count; i++) {
      if (piel) v.fromBufferAttribute(p, i); else { o.getVertexPosition(i, v); v.applyMatrix4(m4) }
      const q = `${Math.round(v.x * 20000)},${Math.round(v.y * 20000)},${Math.round(v.z * 20000)}`; let j = mapa.get(q)
      if (j === undefined) {
        j = P.length / 3; mapa.set(q, j); P.push(v.x, v.y, v.z); cm.setRGB(1, 1, 1); if (px) { const fr = (a) => a - Math.floor(a), X = Math.min(px.width - 1, fr(uv.getX(i) * tm.repeat.x) * px.width | 0), Y = Math.min(px.height - 1, (tm.flipY ? 1 - fr(uv.getY(i) * tm.repeat.y) : fr(uv.getY(i) * tm.repeat.y)) * px.height | 0), e = (Y * px.width + X) * 4; cm.setRGB(px.data[e] / 255, px.data[e + 1] / 255, px.data[e + 2] / 255, T.SRGBColorSpace) }
        C.push(k.r * cm.r * (c ? c.getX(i) : 1), k.g * cm.g * (c ? c.getY(i) : 1), k.b * cm.b * (c ? c.getZ(i) : 1))
        if (indice) { if (piel) for (let e = 0; e < 4; e++) { HI.push(g.attributes.skinIndex.getComponent(i, e)); HW.push(g.attributes.skinWeight.getComponent(i, e)) } else { HI.push(hu ? indice[hu.name] ?? 0 : 0, 0, 0, 0); HW.push(1, 0, 0, 0) } }
      }
      nuevo[i] = j
    }
    const n = g.index ? g.index.count : p.count, at = (i) => nuevo[g.index ? g.index.getX(i) : i]
    for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + (dada ? 2 : 1)), d = at(i + (dada ? 1 : 2)); if (a !== b && b !== d && a !== d) I.push(a, b, d) }
  })
  if (!I.length) throw new Error('Acá no hay ninguna superficie para convertir')
  const M = { P: new Float32Array(P), C: new Float32Array(C), I: new Uint32Array(I), HI: indice ? new Uint16Array(HI) : null, HW: indice ? new Float32Array(HW) : null }; normales(M); return M
}
const cachePx = new WeakMap()
function pixeles(t) { const i = t.image; if (!i) return null; if (cachePx.has(i)) return cachePx.get(i); let d = null; try { if (i.data) d = { data: i.data, width: i.width, height: i.height }; else { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0); d = g.getImageData(0, 0, c.width, c.height) } } catch { /* imagen protegida: queda el color liso */ } cachePx.set(i, d); return d }
export const leerPixel = (t, u, v) => { const p = pixeles(t); if (!p) return null; const f = (a) => a - Math.floor(a), X = Math.min(p.width - 1, f(u * t.repeat.x) * p.width | 0), y = f(v * t.repeat.y), Y = Math.min(p.height - 1, (t.flipY ? 1 - y : y) * p.height | 0), e = (Y * p.width + X) * 4; return new T.Color().setRGB(p.data[e] / 255, p.data[e + 1] / 255, p.data[e + 2] / 255, T.SRGBColorSpace) }
