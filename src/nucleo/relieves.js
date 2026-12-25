// Relieves finos (trama de tela, poros, cuero) como mapas de normales, y calcos: dibujos SVG o imágenes aplicados sobre una superficie.
import * as T from 'three'

/** Lado del mosaico en metros para cada relieve */
export const RELIEVES = { ninguno: 0, tela: 0.032, cordura: 0.036, lana: 0.05, cuero: 0.06, piel: 0.04, goma: 0.03, metal: 0.06, pelo: 0.05 }
const N = 512, cache = new Map()
const az = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v) }
const f3 = (t) => t * t * (3 - 2 * t), mx = (a, b, t) => a + (b - a) * t
/** Ruido que se repite cada "px" por "py" celdas */
const ruido = (u, v, px, py, s) => { const X = u * px, Y = v * py, x = Math.floor(X), y = Math.floor(Y), a = f3(X - x), b = f3(Y - y), q = (i, j) => az((x + i) % px, (y + j) % py, s); return mx(mx(q(0, 0), q(1, 0), a), mx(q(0, 1), q(1, 1), a), b) }
/** Distancia al borde de celdas irregulares (cuero, piel) */
const celdas = (u, v, n, s) => { const X = u * n, Y = v * n, x = Math.floor(X), y = Math.floor(Y); let a = 9, b = 9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const cx = (x + i + n) % n, cy = (y + j + n) % n, e = Math.hypot(x + i + az(cx, cy, s) - X, y + j + az(cx, cy, s + 9) - Y); if (e < a) { b = a; a = e } else if (e < b) b = e } return b - a }
const S = (v) => 0.5 + 0.5 * Math.sin(v * Math.PI * 2)
const ALTURA = {
  tela: (u, v) => 0.75 * S((u + v) * 26) + 0.25 * S(v * 78) + 0.25 * ruido(u, v, 90, 90, 1),
  cordura: (u, v) => { const n = 22, a = Math.floor(u * n), b = Math.floor(v * n), x = u * n - a, y = v * n - b, h = (a + b) % 2 ? Math.sin(x * Math.PI) * (0.75 + 0.25 * S(y * 3)) : Math.sin(y * Math.PI) * (0.75 + 0.25 * S(x * 3)); return h + 0.2 * ruido(u, v, 100, 100, 2) },
  lana: (u, v) => 0.6 * ruido(u, v, 60, 60, 3) + 0.4 * ruido(u, v, 130, 130, 4),
  cuero: (u, v) => 0.8 * Math.min(1, celdas(u, v, 26, 5) * 3.2) + 0.25 * ruido(u, v, 60, 60, 6),
  piel: (u, v) => 0.5 * Math.min(1, celdas(u, v, 40, 7) * 2.6) + 0.3 * ruido(u, v, 90, 90, 8) + 0.35 * ruido(u, v, 18, 18, 9),
  goma: (u, v) => 0.5 * ruido(u, v, 110, 110, 10) + 0.3 * ruido(u, v, 30, 30, 11),
  metal: (u, v) => 0.7 * ruido(u, v, 6, 170, 12) + 0.3 * ruido(u, v, 3, 60, 13),
  pelo: (u, v) => 0.6 * ruido(u, v, 90, 5, 14) + 0.5 * ruido(u, v, 40, 3, 15)
}
/** Alturas (0 a 1) → normales RGBA */
function aNormales(H, w, h, k, repite = true) {
  const D = new Uint8Array(w * h * 4), at = (x, y) => (repite ? H[((y + h) % h) * w + ((x + w) % w)] : H[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))])
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = (at(x - 1, y) - at(x + 1, y)) * k, dy = (at(x, y - 1) - at(x, y + 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4; D[i] = (dx / l * 0.5 + 0.5) * 255; D[i + 1] = (dy / l * 0.5 + 0.5) * 255; D[i + 2] = (1 / l * 0.5 + 0.5) * 255; D[i + 3] = 255 }
  return D
}
const texDatos = (D, w, h) => { const t = new T.DataTexture(D, w, h, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t }
/** Mapa de normales de un relieve; null si es "ninguno" */
export function relieve(tipo) {
  if (!ALTURA[tipo]) return null
  let t = cache.get(tipo)
  if (!t) { const H = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = ALTURA[tipo](x / N, y / N); t = texDatos(aNormales(H, N, N, 2.4), N, N); t.wrapS = t.wrapT = T.RepeatWrapping; cache.set(tipo, t) }
  return t
}
/** Coordenadas de textura por proyección de caja: todo queda a la misma escala, sin desplegar nada. Parte los vértices donde cambia la cara */
export function uvCaja(g, tam) {
  const p = g.attributes.position, n = g.attributes.normal, I = g.index ? g.index.array : Uint32Array.from({ length: p.count }, (_, i) => i), mapa = new Map(), orden = [], J = new Uint32Array(I.length), eje = []
  for (let i = 0; i < I.length; i += 3) {
    const a = [0, 1, 2].map((k) => Math.abs(n.getComponent(I[i], k) + n.getComponent(I[i + 1], k) + n.getComponent(I[i + 2], k))), e = a[0] > a[1] && a[0] > a[2] ? 0 : a[1] > a[2] ? 1 : 2
    for (let j = 0; j < 3; j++) { const v = I[i + j], c = v * 3 + e; let k = mapa.get(c); if (k === undefined) { k = orden.length; mapa.set(c, k); orden.push(v); eje.push(e) } J[i + j] = k }
  }
  const r = new T.BufferGeometry(), uv = new Float32Array(orden.length * 2)
  for (const [k, a] of Object.entries(g.attributes)) { if (k === 'uv') continue; const q = a.itemSize, b = new a.array.constructor(orden.length * q); orden.forEach((v, i) => { for (let j = 0; j < q; j++) b[i * q + j] = a.array[v * q + j] }); r.setAttribute(k, new T.BufferAttribute(b, q)) }
  orden.forEach((v, i) => { const e = eje[i]; uv[i * 2] = p.getComponent(v, e === 0 ? 2 : 0) / tam; uv[i * 2 + 1] = p.getComponent(v, e === 1 ? 2 : 1) / tam })
  r.setAttribute('uv', new T.BufferAttribute(uv, 2)); r.setIndex(new T.BufferAttribute(J, 1)); return r
}

/* ---------- calcos ---------- */
/** Material de un calco. o: { svg | imagen, rugosidad, metal, relieve }. El relieve levanta lo claro del dibujo */
export function materialCalco(o, ancho, alto) {
  const w = ancho >= alto ? 1024 : Math.max(16, Math.round(1024 * ancho / alto)), h = ancho >= alto ? Math.max(16, Math.round(1024 * alto / ancho)) : 1024
  const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8
  const m = new T.MeshStandardMaterial({ map: t, roughness: o.rugosidad ?? 0.7, metalness: o.metal ?? 0, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  const url = o.svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(o.svg.replace(/^<svg(?![^>]*\swidth=)/, `<svg width="${w}" height="${h}"`).replace(/^<svg(?![^>]*xmlns=)/, '<svg xmlns="http://www.w3.org/2000/svg"')) : o.imagen
  const lista = new Promise((ok) => { const i = new Image(); i.onerror = () => { console.error('No pude leer el dibujo de un calco: revisá el SVG'); ok() }; i.onload = () => {
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, w, h); t.needsUpdate = true
    if (o.relieve) { const d = g.getImageData(0, 0, w, h).data, H = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * w + x) * 4; H[(h - 1 - y) * w + x] = ((d[q] * 0.3 + d[q + 1] * 0.59 + d[q + 2] * 0.11) / 255) * (d[q + 3] / 255) } m.normalMap = texDatos(aNormales(H, w, h, 3 * o.relieve, false), w, h); m.needsUpdate = true }
    ok() }; i.src = url })
  return { m, lista }
}
