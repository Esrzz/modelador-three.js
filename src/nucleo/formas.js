// Formas básicas, deformadores y texturas dibujadas por código.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mix, lim } from './campo.js'
import { relieve } from './relieves.js'
const n = (k, et, def, min, max, paso = 0.01, g = 'Forma') => ({ k, et, def, min, max, paso, g })
const DEF = [n('torsion', 'Torsión (°)', 0, -720, 720, 1, 'Deformar'), n('ahusar', 'Ahusar', 0, -1, 1, 0.01, 'Deformar'), n('doblar', 'Doblar (°)', 0, -270, 270, 1, 'Deformar'), n('inflar', 'Inflar', 0, -1, 1, 0.01, 'Deformar'), n('ruido', 'Irregular', 0, 0, 1, 0.01, 'Deformar'), n('ruidoT', 'Grano', 3, 0.5, 20, 0.1, 'Deformar'), { k: 'facetas', et: 'Facetado (low poly)', def: false, si: true, g: 'Deformar' }]
const sg = (d = 24, k = 'seg', et = 'Lados') => n(k, et, d, 3, 96, 1)
export const FORMAS = {
  caja: { et: 'Caja', p: [n('x', 'Ancho', 1, 0.01, 10), n('y', 'Alto', 1, 0.01, 10), n('z', 'Profundidad', 1, 0.01, 10), n('redondeo', 'Redondeo', 0.03, 0, 1), n('seg', 'Divisiones', 4, 1, 32, 1)], geo: (p) => p.redondeo > 0.001 ? new RoundedBoxGeometry(p.x, p.y, p.z, Math.max(2, p.seg), Math.min(p.redondeo, 0.499 * Math.min(p.x, p.y, p.z))) : new T.BoxGeometry(p.x, p.y, p.z, p.seg, p.seg, p.seg) },
  esfera: { et: 'Esfera', p: [n('r', 'Radio', 0.5, 0.01, 5), sg(32), n('corte', 'Corte', 1, 0.05, 1), n('vuelta', 'Vuelta', 1, 0.05, 1)], geo: (p) => new T.SphereGeometry(p.r, p.seg, Math.max(3, Math.round(p.seg * 0.7)), 0, Math.PI * 2 * p.vuelta, 0, Math.PI * p.corte) },
  cilindro: { et: 'Cilindro', p: [n('r1', 'Radio arriba', 0.4, 0, 5), n('r2', 'Radio abajo', 0.4, 0, 5), n('y', 'Alto', 1, 0.01, 10), sg(32), n('vuelta', 'Vuelta', 1, 0.05, 1), { k: 'abierto', et: 'Sin tapas', def: false, si: true, g: 'Forma' }], geo: (p) => new T.CylinderGeometry(p.r1, p.r2, p.y, p.seg, 16, p.abierto, 0, Math.PI * 2 * p.vuelta) },
  cono: { et: 'Cono', p: [n('r', 'Radio', 0.5, 0.01, 5), n('y', 'Alto', 1, 0.01, 10), sg(32)], geo: (p) => new T.ConeGeometry(p.r, p.y, p.seg, 16) },
  capsula: { et: 'Cápsula', p: [n('r', 'Radio', 0.25, 0.01, 5), n('y', 'Largo', 0.6, 0.01, 10), sg(24)], geo: (p) => new T.CapsuleGeometry(p.r, p.y, 10, p.seg, 12) },
  aro: { et: 'Aro', p: [n('r', 'Radio', 0.4, 0.01, 5), n('tubo', 'Grosor', 0.1, 0.002, 2), sg(48), n('vuelta', 'Vuelta', 1, 0.05, 1)], geo: (p) => new T.TorusGeometry(p.r, p.tubo, 16, p.seg, Math.PI * 2 * p.vuelta) },
  prisma: { et: 'Estrella / polígono', p: [n('puntas', 'Puntas', 5, 3, 24, 1), n('r1', 'Radio externo', 0.5, 0.01, 5), n('r2', 'Radio interno', 0.22, 0.01, 5), n('z', 'Espesor', 0.15, 0.005, 5), n('bisel', 'Bisel', 0.02, 0, 0.3)], geo: (p) => { const s = new T.Shape(); for (let i = 0; i < p.puntas * 2; i++) { const a = (i / p.puntas) * Math.PI, r = i % 2 ? p.r2 : p.r1; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r) } s.closePath(); return new T.ExtrudeGeometry(s, { depth: p.z, bevelEnabled: p.bisel > 0, bevelSize: p.bisel, bevelThickness: p.bisel, bevelSegments: 3 }).translate(0, 0, -p.z / 2) } },
  torno: { et: 'Torno (perfil)', p: [{ k: 'perfil', et: 'Perfil', def: [[0, 0], [0.3, 0], [0.34, 0.06], [0.2, 0.2], [0.16, 0.5], [0.3, 0.8], [0.26, 1], [0, 1]], perfil: true, g: 'Forma' }, { k: 'suave', et: 'Curva suave', def: true, si: true, g: 'Forma' }, sg(48)], geo: (p) => { let q = p.perfil.map(([x, y]) => new T.Vector2(Math.max(0, x), y)); if (p.suave && q.length > 2) q = new T.SplineCurve(q).getPoints(q.length * 8).map((v) => new T.Vector2(Math.max(0, v.x), v.y)); return new T.LatheGeometry(q, p.seg) } },
  tubo: { et: 'Tubo curvo', p: [{ k: 'puntos', et: 'Puntos (x, y, z)', def: [[-0.6, 0, 0], [-0.2, 0.4, 0], [0.2, 0.1, 0.2], [0.6, 0.5, 0]], puntos: true, g: 'Forma' }, n('r', 'Grosor', 0.07, 0.002, 2), n('punta', 'Grosor en la punta', 1, 0, 2), n('seg', 'Detalle', 48, 8, 200, 1), { k: 'cerrado', et: 'Cerrado', def: false, si: true, g: 'Forma' }], geo: (p) => { const c = new T.CatmullRomCurve3(p.puntos.map((q) => new T.Vector3(...q)), p.cerrado), g = new T.TubeGeometry(c, p.seg, p.r, 14, p.cerrado); if (p.punta !== 1 && !p.cerrado) { const a = g.attributes.position, v = new T.Vector3(); for (let i = 0; i < a.count; i++) { const t = Math.floor(i / 15) / p.seg, o = c.getPointAt(t); v.fromBufferAttribute(a, i).sub(o).multiplyScalar(mix(1, p.punta, t)).add(o); a.setXYZ(i, v.x, v.y, v.z) } } return g } },
  plano: { et: 'Plano / terreno', p: [n('x', 'Ancho', 2, 0.1, 100), n('z', 'Largo', 2, 0.1, 100), n('seg', 'Divisiones', 40, 1, 160, 1), n('lomas', 'Lomas', 0, 0, 5), n('lomasT', 'Frecuencia', 1, 0.05, 6)], geo: (p) => { const g = new T.PlaneGeometry(p.x, p.z, p.seg, p.seg).rotateX(-Math.PI / 2), a = g.attributes.position; if (p.lomas) for (let i = 0; i < a.count; i++) a.setY(i, p.lomas * (ruido3(a.getX(i) * p.lomasT, 7.3, a.getZ(i) * p.lomasT) * 0.7 + ruido3(a.getX(i) * p.lomasT * 2.7, 1.3, a.getZ(i) * p.lomasT * 2.7) * 0.3)); return g } }
}
for (const f of Object.values(FORMAS)) f.p.push(...DEF)
const az = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
export function ruido3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), l = (a, b, c) => az(X + a, Y + b, Z + c); return mix(mix(mix(l(0, 0, 0), l(1, 0, 0), u), mix(l(0, 1, 0), l(1, 1, 0), u), v), mix(mix(l(0, 0, 1), l(1, 0, 1), u), mix(l(0, 1, 1), l(1, 1, 1), u), v), w) }

export function crearForma(tipo, p) {
  let g = FORMAS[tipo].geo(p); const a = g.attributes.position, c = new T.Box3().setFromBufferAttribute(a), H = c.max.y - c.min.y || 1, R = Math.max(c.max.x - c.min.x, c.max.z - c.min.z) / 2
  if (p.torsion || p.ahusar || p.doblar || p.inflar || p.ruido) {
    for (let i = 0; i < a.count; i++) {
      let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const t = (y - c.min.y) / H
      let k = 1 - p.ahusar * (p.ahusar > 0 ? t : t - 1 + 0) * (p.ahusar > 0 ? 1 : -1) * (p.ahusar > 0 ? 1 : -1); if (p.ahusar < 0) k = 1 + p.ahusar * (1 - t); k += p.inflar * Math.sin(t * Math.PI); x *= k; z *= k
      if (p.torsion) { const q = (p.torsion * Math.PI / 180) * t, s = Math.sin(q), o = Math.cos(q);[x, z] = [x * o - z * s, x * s + z * o] }
      if (p.doblar) { const q = p.doblar * Math.PI / 180, r = H / q, w = q * t; [x, y] = [r - (r - x) * Math.cos(w), c.min.y + (r - x) * Math.sin(w)] }
      if (p.ruido) { const e = p.ruido * R * 0.5, s = p.ruidoT; x += (ruido3(x * s, y * s, z * s) - 0.5) * e * 2; y += (ruido3(x * s + 31, y * s, z * s) - 0.5) * e * 2; z += (ruido3(x * s, y * s + 17, z * s) - 0.5) * e * 2 }
      a.setXYZ(i, x, y, z)
    }
    g.computeVertexNormals()
  }
  if (p.facetas) { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals() }
  return g
}

const cache = new Map()
export const TEXTURAS = ['ninguna', 'madera', 'ladrillo', 'piedra', 'metal', 'tela', 'cuadros', 'rayas', 'ruido', 'pasto', 'imagen']
export function textura(m) {
  if (!m.textura || m.textura === 'ninguna') return null
  const k = m.textura + (m.textura === 'imagen' ? (m.imagen || '').length + (m.imagen || '').slice(-24) : ''); let t = cache.get(k)
  if (!t) {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8
    if (m.textura === 'imagen') { g.fillStyle = '#ccc'; g.fillRect(0, 0, 512, 512); if (m.imagen) { const i = new Image(); t.userData.lista = new Promise((ok) => { i.onload = () => { g.clearRect(0, 0, 512, 512); g.drawImage(i, 0, 0, 512, 512); t.needsUpdate = true; ok() }; i.onerror = ok }); i.src = m.imagen } }
    else {
      const d = g.createImageData(512, 512), per = (x, y, s) => { const q = 512 / s, f = (a) => ((a % q) + q) % q, X = x / s, Y = y / s, u = X / q, v = Y / q; return mix(mix(ruido3(X, Y, 1), ruido3(X - q, Y, 1), lim(u * 8 - 7)), mix(ruido3(X, Y - q, 1), ruido3(X - q, Y - q, 1), lim(u * 8 - 7)), lim(v * 8 - 7)) + 0 * f(0) }
      for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) {
        let v = 1; const r = per(x, y, 4), s = per(x, y, 48), w = m.textura
        if (w === 'madera') { const tb = Math.floor(x / 128), b = x % 128 < 2 ? 0.4 : 1; v = b * (0.72 + 0.2 * Math.sin((x + tb * 37) * 0.22 + per(x * 0.4 + tb * 90, y * 0.12, 12) * 9) * 0.5 + 0.18 * per(x * 2, y * 0.2, 5)) }
        if (w === 'ladrillo') { const f = Math.floor(y / 64), X = (x + (f % 2) * 64) % 128, j = y % 64 < 6 || X < 6; v = j ? 0.62 + 0.1 * r : 0.8 + 0.18 * az(Math.floor((x + (f % 2) * 64) / 128) % 4, f, 3) - 0.2 * r }
        if (w === 'piedra') { let a = 9, b = 9; const X = x / 85.33, Y = y / 85.33; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const cx = Math.floor(X) + i, cy = Math.floor(Y) + j, mx = (cx + 6) % 6, my = (cy + 6) % 6, e = Math.hypot(cx + 0.15 + 0.7 * az(mx, my, 1) - X, cy + 0.15 + 0.7 * az(mx, my, 2) - Y); if (e < a) { b = a; a = e } else if (e < b) b = e } v = mix(0.35, 0.95, lim((b - a) * 7)) * (0.8 + 0.2 * r) * (0.8 + 0.25 * s) }
        if (w === 'metal') v = 0.82 + 0.14 * per(x * 0.08, y * 3, 4) + 0.06 * s
        if (w === 'tela') v = 0.78 + 0.13 * Math.sin(x * Math.PI / 4) * (Math.floor(y / 8) % 2 ? 1 : -1) + 0.08 * r
        if (w === 'cuadros') v = (Math.floor(x / 64) + Math.floor(y / 64)) % 2 ? 1 : 0.42
        if (w === 'rayas') v = Math.floor(x / 64) % 2 ? 1 : 0.45
        if (w === 'ruido') v = 0.6 + 0.25 * s + 0.2 * r
        if (w === 'pasto') v = 0.55 + 0.35 * per(x * 1.6, y * 0.35, 4) + 0.2 * s
        const q = lim(v) * 255, i = (y * 512 + x) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = q; d.data[i + 3] = 255
      }
      g.putImageData(d, 0, 0)
    }
    cache.set(k, t)
  }
  const q = t.clone(); q.userData = t.userData; q.repeat.set(m.repetir ?? 1, m.repetir ?? 1); q.needsUpdate = true; t.userData.lista?.then(() => { q.needsUpdate = true }); return q
}
export const MATERIAL = { color: '#c9ccd0', rugosidad: 0.7, metal: 0, emision: 0, opacidad: 1, textura: 'ninguna', repetir: 1, barniz: 0, dobleCara: false, relieve: 'ninguno', relieveFuerza: 0.6 }
export function crearMaterial(m = {}, vc = false) {
  m = { ...MATERIAL, ...m }; const t = textura(m), nm = relieve(m.relieve)?.clone(); if (nm) { const k = 8 * (m.repetir ?? 1); nm.repeat.set(k, k); nm.needsUpdate = true }
  return new T.MeshPhysicalMaterial({ color: m.color, roughness: m.rugosidad, metalness: m.metal, emissive: m.emision > 0 ? m.color : '#000', emissiveIntensity: m.emision, opacity: m.opacidad, transparent: m.opacidad < 1, map: t, normalMap: nm || null, normalScale: new T.Vector2(m.relieveFuerza, m.relieveFuerza), bumpMap: t && !nm && m.textura !== 'imagen' ? t : null, bumpScale: 1.2, clearcoat: m.barniz, side: m.dobleCara ? T.DoubleSide : T.FrontSide, vertexColors: vc })
}
