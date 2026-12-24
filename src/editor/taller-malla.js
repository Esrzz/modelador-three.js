// Esculpir, pintar y editar una malla. Trabaja siempre con los huesos en reposo.
import * as T from 'three'
import { vecinos, normales, normalesDe, normalTri, geometria, refrescar, refinar, celda, recorrer, pinturaDe, reempacar, marcarUV, texturaDe, extruir, borrarTris, juntar, nuevaCara, invertir } from '../nucleo/malla.js'

export const PINCELES = { inflar: 'Agregar', capa: 'Capa pareja', hundir: 'Hundir', surco: 'Surco', suavizar: 'Suavizar', aplanar: 'Aplanar', rellenar: 'Rellenar', arrastrar: 'Arrastrar', pellizcar: 'Pellizcar', inflarTodo: 'Inflar', detalle: 'Solo dar detalle' }
export const PINTURAS = { pincel: 'Pincel', lapiz: 'Lápiz', difuminar: 'Difuminar', balde: 'Balde', gotero: 'Copiar color', linea: 'Línea', rectangulo: 'Rectángulo', circulo: 'Círculo', triangulo: 'Triángulo', estrella: 'Estrella', corazon: 'Corazón' }
export const FORMAS2D = ['linea', 'rectangulo', 'circulo', 'triangulo', 'estrella', 'corazon']
export const BALDES = { conectado: 'Pieza conectada', plana: 'Cara plana', color: 'Zona del mismo color', todo: 'Todo' }
export const A = { radio: 0.1, simetria: true, esc: { pincel: 'inflar', fuerza: 0.4, detallar: false, fino: 0.3 }, pin: { herr: 'pincel', radio: 0.05, opacidad: 0.8, dureza: 0.5, color: '#c23b3f', balde: 'conectado', relleno: true, grosor: 4, atravesar: false }, ed: { que: 'caras', plana: true, recuadro: false } }
const S8 = (c) => { const k = new T.Color(c).getHex(T.SRGBColorSpace); return [k >> 16, (k >> 8) & 255, k & 255] }

export function crearTaller({ lienzo, sobre, R, escena, orbita, camara, pedir, alTerminar, alColor, alElegir, tc }) {
  let cur = null, modo = null, trazo = null, dab0 = null, sucioP = false, tFin
  const m4 = new T.Matrix4(), v3 = new T.Vector3(), aro = new T.Mesh(new T.RingGeometry(0.965, 1, 64), new T.MeshBasicMaterial({ color: '#ff5a26', depthTest: false, transparent: true, side: T.DoubleSide })); aro.visible = false; aro.renderOrder = 99; escena.add(aro)
  const pivote = new T.Object3D(), ay = new T.Group(); ay.userData.ayuda = true; let selV = new Set(), selT = new Set(), arr = null
  const eje = () => cur.eje, refl = (p) => { const q = [p[0], p[1], p[2]]; q[eje()] *= -1; return q }

  /* ---------- abrir y cerrar ---------- */
  function abrir(r, nuevo, ejeSim = 0) {
    if (cur?.r === r && modo === nuevo) return; cerrar(); modo = nuevo; cur = { r, M: r.M, malla: r.malla, pintura: r.pintura, eje: ejeSim }; if (!cur.M.V) vecinos(cur.M)
    const c = caja(); cur.diag = c.diag; selV.clear(); selT.clear()
    if (modo === 'pintar' && !cur.pintura) { if (refinar(cur.M, cur.diag / 42, { suave: cur.malla.geometry.userData.sombreado === 'suave' })) vecinos(cur.M); cur.pintura = r.pintura = pinturaDe(cur.M); ponerPintura(); rehacer(); sucioP = true }
    if (modo === 'editar') { cur.malla.parent.add(ay, pivote); dibujarSel() } pedir()
  }
  function cerrar() { asentar(); aro.visible = false; ay.clear(); ay.removeFromParent(); if (tc.object === pivote) tc.detach(); pivote.removeFromParent(); limpiarSobre(); cur = null; modo = null; trazo = null }
  /** Guarda lo pendiente (la pintura se guarda un instante después del trazo para no trabar) */
  function asentar() { clearTimeout(tFin); if (cur && cur.pend) { cur.pend = false; const p = sucioP; sucioP = false; alTerminar(cur.r, p) } }
  const terminar = (ya) => { if (!cur) return; cur.pend = true; clearTimeout(tFin); if (ya) asentar(); else tFin = setTimeout(asentar, 260) }
  const caja = () => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9], P = cur.M.P; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i] } return { lo, hi, diag: Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) } }
  function ponerPintura() { const mat = cur.malla.material; mat.map?.dispose(); mat.map = texturaDe(cur.pintura); mat.needsUpdate = true }
  /** Vuelve a armar la geometría visible (cambió la cantidad de triángulos) */
  function rehacer(som = cur.malla.geometry.userData.sombreado) { const g = geometria(cur.M, { sombreado: som, lado: cur.pintura?.lado || 0 }); cur.malla.geometry.dispose(); cur.malla.geometry = g; if (!cur.M.V) vecinos(cur.M) }
  /** Cambios de geometría que tienen que llevarse la pintura con ellos */
  function topologia(f) { if (cur.pintura) marcarUV(cur.M, cur.pintura.lado); const r = f(cur.M); if (cur.pintura) { cur.pintura = cur.r.pintura = reempacar(cur.M, cur.pintura); ponerPintura(); sucioP = true } if (!cur.M.V) vecinos(cur.M); rehacer(); return r }

  /* ---------- rayo propio: mucho más rápido que el genérico para mallas densas ---------- */
  const rc = new T.Raycaster(), nd = new T.Vector2()
  function rayo(e) { const r = lienzo.getBoundingClientRect(); nd.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); rc.setFromCamera(nd, camara()); cur.malla.updateWorldMatrix(true, false); m4.copy(cur.malla.matrixWorld).invert(); const o = rc.ray.origin.clone().applyMatrix4(m4), d = rc.ray.direction.clone().transformDirection(m4); return [o, d] }
  function golpe(e) {
    const [o, d] = rayo(e), { P, I } = cur.M, ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z, dos = cur.malla.material.side === T.DoubleSide; let mejor = 1e9, tri = -1, bu = 0, bv = 0
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = P[a], ay2 = P[a + 1], az = P[a + 2], e1x = P[b] - ax, e1y = P[b + 1] - ay2, e1z = P[b + 2] - az, e2x = P[c] - ax, e2y = P[c + 1] - ay2, e2z = P[c + 2] - az
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (dos ? Math.abs(det) < 1e-14 : det < 1e-14) continue
      const q = 1 / det, tx = ox - ax, ty = oy - ay2, tz = oz - az, u = (tx * px + ty * py + tz * pz) * q; if (u < 0 || u > 1) continue
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * q; if (v < 0 || u + v > 1) continue
      const t = (e2x * qx + e2y * qy + e2z * qz) * q; if (t > 1e-6 && t < mejor) { mejor = t; tri = i / 3; bu = u; bv = v }
    }
    if (tri < 0) return null
    const n = normalTri(cur.M, tri), k = [0, 1, 2].map((j) => I[tri * 3 + j] * 3), N = cur.M.N, w = 1 - bu - bv, ns = [0, 1, 2].map((j) => N[k[0] + j] * w + N[k[1] + j] * bu + N[k[2] + j] * bv)
    return { p: [ox + dx * mejor, oy + dy * mejor, oz + dz * mejor], n, ns, tri, b: [w, bu, bv] }
  }
  const escalaM = () => { const s = cur.malla.getWorldScale(v3); return (Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3 || 1 }
  const radio = () => (modo === 'pintar' ? A.pin.radio : A.radio)

  /* ---------- esculpir ---------- */
  function esculpir(p, n, delta, presion) {
    const M = cur.M, R2 = radio() / escalaM() * 1, RR = R2 * R2, E = A.esc, tipo = trazo.tipo, k = E.fuerza * presion
    if (E.detallar || tipo === 'detalle') { const fin = R2 * (0.62 - 0.54 * E.fino); if (hayLargos(p, R2 * 1.1, fin) && M.P.length / 3 < 260000) { if (cur.pintura && !M.UV) marcarUV(M, cur.pintura.lado); const q = R2 * R2 * 1.44; if (refinar(M, fin, { vueltas: 2, dentro: (x, y, z) => (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2 < q })) { vecinos(M); trazo.nuevos = true } } }
    if (tipo === 'detalle') return
    const { P, N, V } = M, L = [], W = []; for (let i = 0; i < P.length; i += 3) { const x = P[i] - p[0], y = P[i + 1] - p[1], z = P[i + 2] - p[2], d = x * x + y * y + z * z; if (d < RR) { const t = 1 - d / RR; L.push(i / 3); W.push(t * t) } }
    if (!L.length) return
    if (tipo === 'suavizar') { const o = new Float32Array(L.length * 3); L.forEach((i, j) => { let x = 0, y = 0, z = 0, c = 0; for (let q = V.c[i] * 2; q < V.c[i + 1] * 2; q++) { const a = V.v[q] * 3; x += P[a]; y += P[a + 1]; z += P[a + 2]; c++ } c ||= 1; o[j * 3] = x / c; o[j * 3 + 1] = y / c; o[j * 3 + 2] = z / c }); L.forEach((i, j) => { const w = Math.min(1, W[j] * k * 1.6); for (let q = 0; q < 3; q++) P[i * 3 + q] += (o[j * 3 + q] - P[i * 3 + q]) * w }) }
    else {
      let c = p, m = n; if (tipo === 'aplanar' || tipo === 'capa' || tipo === 'rellenar') { c = [0, 0, 0]; m = [0, 0, 0]; let s = 0; L.forEach((i, j) => { const w = W[j]; s += w; for (let q = 0; q < 3; q++) { c[q] += P[i * 3 + q] * w; m[q] += N[i * 3 + q] * w } }); const l = Math.hypot(...m) || 1; c = c.map((v) => v / s); m = m.map((v) => v / l) }
      L.forEach((i, j) => {
        const a = i * 3, w = W[j]; let f
        if (tipo === 'inflar' || tipo === 'hundir') { f = (tipo === 'inflar' ? 1 : -1) * w * k * R2 * 0.075; for (let q = 0; q < 3; q++) P[a + q] += (N[a + q] * 0.4 + n[q] * 0.6) * f }
        else if (tipo === 'inflarTodo') { f = w * k * R2 * 0.07; for (let q = 0; q < 3; q++) P[a + q] += N[a + q] * f }
        else if (tipo === 'surco') { f = -(w ** 3) * k * R2 * 0.13; for (let q = 0; q < 3; q++) P[a + q] += n[q] * f + (p[q] - P[a + q]) * w * k * 0.06 }
        else if (tipo === 'capa' || tipo === 'aplanar' || tipo === 'rellenar') { const alto = tipo === 'capa' ? R2 * 0.13 * k : 0; let d = (P[a] - c[0]) * m[0] + (P[a + 1] - c[1]) * m[1] + (P[a + 2] - c[2]) * m[2] - alto; if ((tipo === 'capa' || tipo === 'rellenar') && d > 0) return; f = -d * Math.min(1, w * (tipo === 'capa' ? 1.2 : k * 0.9)); for (let q = 0; q < 3; q++) P[a + q] += m[q] * f }
        else if (tipo === 'pellizcar') for (let q = 0; q < 3; q++) P[a + q] += (p[q] - P[a + q]) * w * k * 0.13
        else if (tipo === 'arrastrar') for (let q = 0; q < 3; q++) P[a + q] += delta[q] * w
      })
    }
    normalesDe(M, L)
  }
  const hayLargos = (p, r, max) => { const { P, I } = cur.M, r2 = r * r, m2 = max * max; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, x = P[a] - p[0], y = P[a + 1] - p[1], z = P[a + 2] - p[2]; const b = I[i + 1] * 3, c = I[i + 2] * 3; const ab = (P[a] - P[b]) ** 2 + (P[a + 1] - P[b + 1]) ** 2 + (P[a + 2] - P[b + 2]) ** 2, bc = (P[c] - P[b]) ** 2 + (P[c + 1] - P[b + 1]) ** 2 + (P[c + 2] - P[b + 2]) ** 2; if (Math.max(ab, bc) <= m2) continue; if (Math.sqrt(x * x + y * y + z * z) - Math.sqrt(Math.max(ab, bc)) < r * 0.8) return true } return false }

  /* ---------- pintar ---------- */
  /** f(x,y,z,píxel) devuelve cuánto pintar (0 a 1). cerca(a,b,c) descarta triángulos lejanos */
  function pintarPix(cerca, f, col) {
    const { M, pintura } = cur, { P, I } = M, { D, lado } = pintura, n = I.length / 3, s = celda(n, lado), por = Math.ceil(Math.sqrt(n / 2)), filas = new Set()
    for (let t = 0; t < n; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; if (!cerca(a, b, c, t)) continue; let toco = false; recorrer(t, por, s, lado, (q, u, v, w) => { const k = f(P[a] * u + P[b] * v + P[c] * w, P[a + 1] * u + P[b + 1] * v + P[c + 1] * w, P[a + 2] * u + P[b + 2] * v + P[c + 2] * w, q); if (k > 0.003) { toco = true; const z = typeof col === 'function' ? col(q) : col; D[q] += (z[0] - D[q]) * k; D[q + 1] += (z[1] - D[q + 1]) * k; D[q + 2] += (z[2] - D[q + 2]) * k } }); if (toco) { const y = Math.floor((t >> 1) / por) * s; for (let j = 0; j < s; j++) filas.add(y + j) } }
    if (!filas.size) return false; subir(filas); sucioP = true; return true
  }
  function subir(filas) { const t = cur.malla.material.map, w = cur.pintura.lado * 4; if (filas && filas.size < 700) for (const y of [...filas].sort((a, b) => a - b)) t.addUpdateRange(y * w, w); else t.clearUpdateRanges(); t.needsUpdate = true; pedir() }
  function pincelada(p, n, presion) {
    const { P } = cur.M, B = A.pin, lap = trazo.tipo === 'lapiz', r = (radio() / escalaM()) * (lap ? 0.35 : 1) * (lap ? 1 : 1), r2 = r * r, op = (lap ? 1 : B.opacidad * 0.55) * presion, du = lap ? 0.86 : B.dureza * 0.95, nt = [0, 0, 0]
    const cerca = (a, b, c, t) => { const cx = (P[a] + P[b] + P[c]) / 3, cy = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, cz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3, tr = Math.sqrt(Math.max((P[a] - cx) ** 2 + (P[a + 1] - cy) ** 2 + (P[a + 2] - cz) ** 2, (P[b] - cx) ** 2 + (P[b + 1] - cy) ** 2 + (P[b + 2] - cz) ** 2, (P[c] - cx) ** 2 + (P[c + 1] - cy) ** 2 + (P[c + 2] - cz) ** 2)); if ((cx - p[0]) ** 2 + (cy - p[1]) ** 2 + (cz - p[2]) ** 2 > (r + tr) ** 2) return false; normalTri(cur.M, t, nt); return nt[0] * n[0] + nt[1] * n[1] + nt[2] * n[2] > -0.15 }
    const peso = (x, y, z) => { const d = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2; if (d >= r2) return 0; const q = Math.sqrt(d) / r; return op * (q <= du ? 1 : 1 - (q - du) / (1 - du)) }
    if (trazo.tipo === 'difuminar') { const s = [0, 0, 0, 0], D = cur.pintura.D; const n0 = cur.M.I.length / 3, ce = celda(n0, cur.pintura.lado), por = Math.ceil(Math.sqrt(n0 / 2)), { I } = cur.M; for (let t = 0; t < n0; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3; if (!cerca(a, b, c, t)) continue; recorrer(t, por, ce, cur.pintura.lado, (q, u, v, w) => { const k = peso(P[a] * u + P[b] * v + P[c] * w, P[a + 1] * u + P[b + 1] * v + P[c + 1] * w, P[a + 2] * u + P[b + 2] * v + P[c + 2] * w); if (k) { s[0] += D[q] * k; s[1] += D[q + 1] * k; s[2] += D[q + 2] * k; s[3] += k } }) } if (s[3]) pintarPix(cerca, (x, y, z) => peso(x, y, z) * 0.4, [s[0] / s[3], s[1] / s[3], s[2] / s[3]]); return }
    pintarPix(cerca, peso, trazo.col)
  }
  const pixelEn = (h) => { const n = cur.M.I.length / 3, { D, lado } = cur.pintura, s = celda(n, lado), por = Math.ceil(Math.sqrt(n / 2)); let m = 9, q0 = 0; recorrer(h.tri, por, s, lado, (q, u, v, w) => { const d = (u - h.b[0]) ** 2 + (v - h.b[1]) ** 2 + (w - h.b[2]) ** 2; if (d < m) { m = d; q0 = q } }); return [D[q0], D[q0 + 1], D[q0 + 2]] }
  /** Triángulos que se alcanzan desde uno sin cruzar un límite */
  function zona(t0, sigue) { const { I, V } = cur.M, ok = new Set([t0]), pila = [t0]; while (pila.length) { const t = pila.pop(); for (let j = 0; j < 3; j++) { const v = I[t * 3 + j], w = I[t * 3 + ((j + 1) % 3)]; for (let q = V.c[v]; q < V.c[v + 1]; q++) { const u = V.t[q]; if (ok.has(u)) continue; const a = u * 3; if ((I[a] === w || I[a + 1] === w || I[a + 2] === w) && sigue(u, t)) { ok.add(u); pila.push(u) } } } } return ok }
  const plana = (t0) => { const n0 = normalTri(cur.M, t0), n = [0, 0, 0]; return zona(t0, (u) => { normalTri(cur.M, u, n); return n[0] * n0[0] + n[1] * n0[1] + n[2] * n0[2] > 0.996 }) }
  function balde(h) {
    const n = cur.M.I.length / 3; let Z; if (A.pin.balde === 'conectado') Z = zona(h.tri, () => true); else if (A.pin.balde === 'plana') Z = plana(h.tri)
    else if (A.pin.balde === 'color') { const { D, lado } = cur.pintura, s = celda(n, lado), por = Math.ceil(Math.sqrt(n / 2)), med = (t) => { const c = t >> 1, k = Math.floor(s / 3.4), x = (c % por) * s + (t & 1 ? s - 1 - k : k), y = Math.floor(c / por) * s + (t & 1 ? s - 1 - k : k), q = (y * lado + x) * 4; return [D[q], D[q + 1], D[q + 2]] }, c0 = pixelEn(h); Z = zona(h.tri, (u) => { const c = med(u); return Math.abs(c[0] - c0[0]) + Math.abs(c[1] - c0[1]) + Math.abs(c[2] - c0[2]) < 48 }) }
    const c = S8(A.pin.color), sim = A.simetria && Z && Z.size < n ? new Set(Z) : null; if (sim) { const { P, I } = cur.M, K = (t, s) => { const q = [0, 1, 2].map((j) => (P[I[t * 3] * 3 + j] + P[I[t * 3 + 1] * 3 + j] + P[I[t * 3 + 2] * 3 + j]) / 3); q[eje()] *= s; return q.map((v) => Math.round((v / cur.diag) * 900)).join() }, E = new Set([...Z].map((t) => K(t, -1))); for (let t = 0; t < n; t++) if (E.has(K(t, 1))) sim.add(t) }
    pintarPix((a, b, d, t) => !Z || (sim || Z).has(t), () => A.pin.opacidad >= 0.79 ? 1 : A.pin.opacidad, c); terminar()
  }
  /* formas planas proyectadas desde la cámara */
  const ctx = sobre.getContext('2d'), limpiarSobre = () => ctx.clearRect(0, 0, sobre.width, sobre.height)
  function poligono(f, a, b, reg) {
    let w = b[0] - a[0], h = b[1] - a[1]; if (reg) { const m = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * m; h = Math.sign(h || 1) * m } const cx = a[0] + w / 2, cy = a[1] + h / 2, L = (p) => p.map(([x, y]) => [cx + (x * w) / 2, cy + (y * h) / 2])
    if (f === 'linea') return [a, b]; if (f === 'rectangulo') return L([[-1, -1], [1, -1], [1, 1], [-1, 1]]); if (f === 'triangulo') return L([[0, -1], [1, 1], [-1, 1]]); if (f === 'circulo') return L(Array.from({ length: 56 }, (_, i) => [Math.cos((i / 28) * Math.PI), Math.sin((i / 28) * Math.PI)]))
    if (f === 'estrella') return L(Array.from({ length: 10 }, (_, i) => { const q = (i / 5) * Math.PI, r = i % 2 ? 0.42 : 1; return [Math.sin(q) * r, -Math.cos(q) * r] }))
    return L(Array.from({ length: 48 }, (_, i) => { const t = (i / 24) * Math.PI; return [Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + 0.05] }))
  }
  const distPoli = (P, x, y, cerrado) => { let d = 1e18, s = 1; const n = P.length; for (let i = 0, j = n - 1; i < n; j = i++) { if (!cerrado && i === 0) continue; const [ax, ay2] = P[j], [bx, by] = P[i], ex = bx - ax, ey = by - ay2, wx = x - ax, wy = y - ay2, t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9))); d = Math.min(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); if (ay2 > y !== by > y && x < ((bx - ax) * (y - ay2)) / (by - ay2) + ax) s = -s } return cerrado ? s * Math.sqrt(d) : Math.sqrt(d) }
  function dibujarSobre() { const { ini, fin } = trazo, Q = poligono(trazo.tipo, ini, fin, trazo.reg), k = sobre.width / sobre.clientWidth; limpiarSobre(); ctx.save(); ctx.scale(k, k); ctx.beginPath(); Q.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p)); if (trazo.tipo !== 'linea') ctx.closePath(); ctx.globalAlpha = 0.75; ctx.strokeStyle = ctx.fillStyle = A.pin.color; ctx.lineWidth = A.pin.grosor; ctx.lineCap = 'round'; if (A.pin.relleno && trazo.tipo !== 'linea') ctx.fill(); else ctx.stroke(); ctx.restore() }
  function profundidad() { // qué se ve desde la cámara, para no pintar lo de atrás
    const W = 1024, r = lienzo.getBoundingClientRect(), Hh = Math.max(16, Math.round((W * r.height) / r.width)), rt = new T.WebGLRenderTarget(W, Hh, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }), mat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float d;void main(){vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float d;void main(){gl_FragColor=vec4(d);}' }), s = new T.Scene(), m = new T.Mesh(cur.malla.geometry, mat); m.matrixAutoUpdate = false; m.matrix.copy(cur.malla.matrixWorld); m.frustumCulled = false; s.add(m)
    const c0 = new T.Color(), a0 = R.getClearAlpha(); R.getClearColor(c0); R.setRenderTarget(rt); R.setClearColor('#000', 0); R.clear(); R.render(s, camara()); const B = new Float32Array(W * Hh * 4); R.readRenderTargetPixels(rt, 0, 0, W, Hh, B); R.setRenderTarget(null); R.setClearColor(c0, a0); rt.dispose(); mat.dispose(); return (x, y) => { const X = Math.min(W - 1, Math.max(0, (x / r.width) * W | 0)), Y = Math.min(Hh - 1, Math.max(0, (1 - y / r.height) * Hh | 0)); let m2 = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) m2 = Math.max(m2, B[(Math.min(Hh - 1, Math.max(0, Y + i)) * W + Math.min(W - 1, Math.max(0, X + j))) * 4]); return m2 }
  }
  function estampar() {
    const { ini, fin, tipo, reg } = trazo; limpiarSobre(); if (Math.hypot(ini[0] - fin[0], ini[1] - fin[1]) < 3) return
    const Q = poligono(tipo, ini, fin, reg), cer = tipo !== 'linea', lleno = cer && A.pin.relleno, gr = A.pin.grosor / 2, r = lienzo.getBoundingClientRect(), cam = camara(); cam.updateMatrixWorld(); cur.malla.updateWorldMatrix(true, false); const mv = new T.Matrix4().multiplyMatrices(cam.matrixWorldInverse, cur.malla.matrixWorld), mp = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, mv).elements, vz = mv.elements
    const pr = (x, y, z) => { const w = mp[3] * x + mp[7] * y + mp[11] * z + mp[15]; return [((mp[0] * x + mp[4] * y + mp[8] * z + mp[12]) / w + 1) / 2 * r.width, (1 - (mp[1] * x + mp[5] * y + mp[9] * z + mp[13]) / w) / 2 * r.height, w] }, prof = A.pin.atravesar ? null : profundidad(), eps = cur.diag * escalaM() * 0.012
    const x0 = Math.min(...Q.map((p) => p[0])) - gr - 2, x1 = Math.max(...Q.map((p) => p[0])) + gr + 2, y0 = Math.min(...Q.map((p) => p[1])) - gr - 2, y1 = Math.max(...Q.map((p) => p[1])) + gr + 2, { P } = cur.M, col = S8(A.pin.color), op = A.pin.opacidad >= 0.79 ? 1 : A.pin.opacidad
    for (const s of A.simetria ? [1, -1] : [1]) { const E = (x, y, z) => { if (s < 0) { const q = [x, y, z]; q[eje()] *= -1; return q } return [x, y, z] }
      pintarPix((a, b, c) => { const p = [a, b, c].map((i) => pr(...E(P[i], P[i + 1], P[i + 2]))); if (p.some((q) => q[2] <= 0)) return false; if (Math.max(p[0][0], p[1][0], p[2][0]) < x0 || Math.min(p[0][0], p[1][0], p[2][0]) > x1 || Math.max(p[0][1], p[1][1], p[2][1]) < y0 || Math.min(p[0][1], p[1][1], p[2][1]) > y1) return false; const g = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[0][0]); return A.pin.atravesar || g * s < 0 },
        (x, y, z) => { const e = E(x, y, z), q = pr(...e); if (q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1) return 0; const d = distPoli(Q, q[0], q[1], cer), k = lleno ? 0.5 - d : gr + 0.5 - Math.abs(d); if (k <= 0) return 0; if (prof) { const w = -(vz[2] * e[0] + vz[6] * e[1] + vz[10] * e[2] + vz[14]); if (w > prof(q[0], q[1]) + eps) return 0 } return Math.min(1, k) * op }, col) }
    terminar()
  }

  /* ---------- editar geometría ---------- */
  const matP = new T.PointsMaterial({ size: 6, sizeAttenuation: false, vertexColors: true, depthTest: true }), matL = new T.LineBasicMaterial({ color: '#1c2b36', transparent: true, opacity: 0.45 }), matS = new T.MeshBasicMaterial({ color: '#ff5a26', transparent: true, opacity: 0.5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), matLs = new T.LineBasicMaterial({ color: '#ff5a26', depthTest: false })
  function dibujarSel() {
    ay.children.forEach((o) => o.geometry.dispose()); ay.clear(); const { P, I } = cur.M, n = P.length / 3, pos = new T.BufferAttribute(P, 3), pon = (o) => { o.userData.ayuda = true; o.raycast = () => {}; o.renderOrder = 90; ay.add(o) }
    if (I.length < 240000) { const e = [], lib = new Map(); for (let i = 0; i < I.length; i += 3) for (let j = 0; j < 3; j++) { const a = I[i + j], b = I[i + ((j + 1) % 3)], k = a < b ? a * 4194304 + b : b * 4194304 + a; if (!lib.has(k)) { lib.set(k, 1); e.push(a, b) } } const g = new T.BufferGeometry(); g.setAttribute('position', pos); g.setIndex(e); pon(new T.LineSegments(g, matL)) }
    if (A.ed.que === 'puntos' && n < 40000) { const g = new T.BufferGeometry(), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(selV.has(i) ? [1, 0.12, 0.02] : [0.03, 0.09, 0.14], i * 3); g.setAttribute('position', pos); g.setAttribute('color', new T.BufferAttribute(c, 3)); pon(new T.Points(g, matP)) }
    if (A.ed.que === 'aristas' && selV.size) { const e = []; for (let i = 0; i < I.length; i += 3) for (let j = 0; j < 3; j++) { const a = I[i + j], b = I[i + ((j + 1) % 3)]; if (selV.has(a) && selV.has(b)) e.push(a, b) } const g = new T.BufferGeometry(); g.setAttribute('position', pos); g.setIndex(e); pon(new T.LineSegments(g, matLs)) }
    if (selT.size) { const g = new T.BufferGeometry(); g.setAttribute('position', pos); g.setIndex([...selT].flatMap((t) => [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]])); pon(new T.Mesh(g, matS)) }
    if (selV.size) { const c = [0, 0, 0]; for (const v of selV) for (let j = 0; j < 3; j++) c[j] += P[v * 3 + j] / selV.size; pivote.position.fromArray(c); pivote.rotation.set(0, 0, 0); pivote.scale.set(1, 1, 1); pivote.updateMatrix(); tc.attach(pivote) } else if (tc.object === pivote) tc.detach()
    alElegir?.(); pedir()
  }
  const deT = () => { selV = new Set([...selT].flatMap((t) => [cur.M.I[t * 3], cur.M.I[t * 3 + 1], cur.M.I[t * 3 + 2]])) }, deV = () => { selT = new Set(); const { I } = cur.M; for (let t = 0; t < I.length / 3; t++) if (selV.has(I[t * 3]) && selV.has(I[t * 3 + 1]) && selV.has(I[t * 3 + 2])) selT.add(t) }
  function elegirEn(e) {
    const h = golpe(e), suma = e.shiftKey; if (!h) { if (!suma) { selV.clear(); selT.clear(); dibujarSel() } return }
    if (!suma && A.ed.que !== 'caras') selV = new Set(); const { I, P } = cur.M, k = [0, 1, 2].map((j) => I[h.tri * 3 + j])
    if (A.ed.que === 'caras') { const Z = A.ed.plana ? plana(h.tri) : new Set([h.tri]), ya = selT.has(h.tri); if (!suma) selT = ya && selT.size === Z.size ? new Set() : new Set(Z); else for (const t of Z) ya ? selT.delete(t) : selT.add(t); deT() }
    else { const o = h.b.map((v, i) => [v, k[i]]).sort((a, b) => b[0] - a[0]); if (A.ed.que === 'puntos') { const d = k.map((v) => [Math.hypot(P[v * 3] - h.p[0], P[v * 3 + 1] - h.p[1], P[v * 3 + 2] - h.p[2]), v]).sort((a, b) => a[0] - b[0])[0][1]; suma && selV.has(d) ? selV.delete(d) : selV.add(d) } else { selV.add(o[0][1]); selV.add(o[1][1]) } deV(); if (A.ed.que === 'aristas') selT = new Set() }
    dibujarSel()
  }
  function recuadro(a, b, suma) { const r = lienzo.getBoundingClientRect(), x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), { P } = cur.M; if (!suma) selV = new Set(); for (let i = 0; i < P.length; i += 3) { v3.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(cur.malla.matrixWorld).project(camara()); const x = ((v3.x + 1) / 2) * r.width, y = ((1 - v3.y) / 2) * r.height; if (x > x0 && x < x1 && y > y0 && y < y1 && v3.z < 1) selV.add(i / 3) } deV(); if (A.ed.que === 'caras') deT(); dibujarSel() }
  function empezarMover() { const { P } = cur.M; arr = { P0: P.slice(), inv: pivote.matrix.clone().invert(), esp: null }; if (A.simetria) { const K = (x, y, z) => `${Math.round((x / cur.diag) * 4000)},${Math.round((y / cur.diag) * 4000)},${Math.round((z / cur.diag) * 4000)}`, m = new Map(); for (let i = 0; i < P.length; i += 3) m.set(K(P[i], P[i + 1], P[i + 2]), i / 3); arr.esp = new Map(); for (const v of selV) { const q = refl([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), o = m.get(K(...q)); if (o !== undefined && o !== v && !selV.has(o)) arr.esp.set(v, o) } } }
  function moverSel() { if (!arr) empezarMover(); pivote.updateMatrix(); m4.multiplyMatrices(pivote.matrix, arr.inv); const { P } = cur.M; for (const v of selV) { v3.set(arr.P0[v * 3], arr.P0[v * 3 + 1], arr.P0[v * 3 + 2]).applyMatrix4(m4); P.set([v3.x, v3.y, v3.z], v * 3); const o = arr.esp?.get(v); if (o !== undefined) P.set(refl([v3.x, v3.y, v3.z]), o * 3) } normales(cur.M); refrescar(cur.malla.geometry, cur.M, true); for (const o of ay.children) o.geometry.attributes.position.needsUpdate = true; pedir() }
  const soltarSel = () => { if (!arr) return; arr = null; dibujarSel(); terminar(true) }
  const OPS = {
    extruir: () => { const t = topologia((M) => extruir(M, [...selT], cur.diag * 0.05)); selT = new Set(t); deT() }, marco: () => { const t = topologia((M) => extruir(M, [...selT], 0, 0.72)); selT = new Set(t); deT() },
    subdividir: () => { // parte todos los bordes de lo elegido (o de toda la malla)
      const { P, I } = cur.M, clave = (x, y, z) => [x, y, z].map((v) => v.toFixed(5)).join(), med = selT.size ? new Set([...selT].flatMap((k) => [[0, 1], [1, 2], [2, 0]].map(([a, b]) => { const u = I[k * 3 + a] * 3, w = I[k * 3 + b] * 3; return clave((P[u] + P[w]) / 2, (P[u + 1] + P[w + 1]) / 2, (P[u + 2] + P[w + 2]) / 2) }))) : null
      topologia((M) => refinar(M, 0, { vueltas: 1, suave: cur.malla.geometry.userData.sombreado === 'suave', dentro: med && ((x, y, z) => med.has(clave(x, y, z))) })); selV = new Set(); selT = new Set() },
    alisar: () => { const { P, V } = cur.M, L = selV.size ? [...selV] : Array.from({ length: P.length / 3 }, (_, i) => i); for (let r = 0; r < 3; r++) { const o = L.map((i) => { const s = [0, 0, 0]; let c = 0; for (let q = V.c[i] * 2; q < V.c[i + 1] * 2; q++) { for (let j = 0; j < 3; j++) s[j] += P[V.v[q] * 3 + j]; c++ } return s.map((v) => v / (c || 1)) }); L.forEach((i, k) => { for (let j = 0; j < 3; j++) P[i * 3 + j] += (o[k][j] - P[i * 3 + j]) * 0.5 }) } normales(cur.M); refrescar(cur.malla.geometry, cur.M, true) },
    aplanar: () => { const { P, N } = cur.M, c = [0, 0, 0], n = [0, 0, 0]; for (const v of selV) for (let j = 0; j < 3; j++) { c[j] += P[v * 3 + j] / selV.size; n[j] += N[v * 3 + j] } const l = Math.hypot(...n) || 1; for (const v of selV) { let d = 0; for (let j = 0; j < 3; j++) d += (P[v * 3 + j] - c[j]) * (n[j] / l); for (let j = 0; j < 3; j++) P[v * 3 + j] -= (n[j] / l) * d } normales(cur.M); refrescar(cur.malla.geometry, cur.M, true) },
    borrar: () => { if (!selT.size || selT.size >= cur.M.I.length / 3) return; topologia((M) => borrarTris(M, [...selT])); selV = new Set(); selT = new Set() },
    juntar: () => { if (selV.size < 2) return; topologia((M) => juntar(M, [...selV])); selV = new Set(); selT = new Set() },
    cara: () => { if (selV.size !== 3 && selV.size !== 4) return; const { P } = cur.M, c = camara().getWorldPosition(new T.Vector3()).applyMatrix4(m4.copy(cur.malla.matrixWorld).invert()), L = [...selV], o = [0, 1, 2].map((j) => L.reduce((s, v) => s + P[v * 3 + j], 0) / L.length), z = new T.Vector3(c.x - o[0], c.y - o[1], c.z - o[2]).normalize(), x = new T.Vector3(Math.abs(z.y) > 0.9 ? 1 : 0, Math.abs(z.y) > 0.9 ? 0 : 1, 0).cross(z).normalize(), y = z.clone().cross(x), an = (v) => { const d = new T.Vector3(P[v * 3] - o[0], P[v * 3 + 1] - o[1], P[v * 3 + 2] - o[2]); return Math.atan2(d.dot(y), d.dot(x)) }; L.sort((a, b) => an(a) - an(b)); topologia((M) => nuevaCara(M, L)); deV() },
    invertir: () => { topologia((M) => invertir(M, selT.size ? [...selT] : Array.from({ length: M.I.length / 3 }, (_, i) => i))) },
    pintar: () => { const c = new T.Color(A.pin.color); if (cur.pintura) pintarPix((a, b, d, t) => selT.has(t), () => 1, S8(A.pin.color)); else { topologiaColor(c) } },
    crecer: () => { const { V } = cur.M, s = new Set(selV); for (const v of selV) for (let q = V.c[v] * 2; q < V.c[v + 1] * 2; q++) s.add(V.v[q]); selV = s; deV() }, todo: () => { selT = new Set(Array.from({ length: cur.M.I.length / 3 }, (_, i) => i)); deT() }
  }
  /** Colorea caras sin textura: separa los vértices del borde para que el color no se difumine */
  function topologiaColor(c) { const M = cur.M; topologia(() => { extruir(M, [...selT], 0) }); for (const t of selT) for (let j = 0; j < 3; j++) M.C.set([c.r, c.g, c.b], M.I[t * 3 + j] * 3); refrescar(cur.malla.geometry, M, true); deT() }
  function operar(n) { if (!cur) return; OPS[n](); dibujarSel(); terminar(true) }

  /* ---------- mouse, lápiz óptico y dedo ---------- */
  const xy = (e) => { const r = lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }, presion = (e) => (e.pointerType === 'pen' ? Math.max(0.05, e.pressure * 1.6) : 1)
  function aplicar(p, n, e, d) { const lado = () => { const doble = A.simetria && Math.abs(p[eje()]) > radio() * 0.02; const f = modo === 'pintar' ? (a, b) => pincelada(a, b, presion(e)) : (a, b, c) => esculpir(a, b, c, presion(e)); f(p, n, d); if (doble) f(refl(p), refl(n), d && refl(d)) }; lado() }
  function mostrar() { if (modo === 'esculpir') { if (trazo?.nuevos) { trazo.nuevos = false; if (cur.pintura) { cur.pintura = cur.r.pintura = reempacar(cur.M, cur.pintura); ponerPintura(); sucioP = true } rehacer() } else refrescar(cur.malla.geometry, cur.M) } pedir() }
  function bajar(e) {
    if (!cur || e.button !== 0 || e.altKey || trazo || (tc.axis && modo === 'editar')) return
    const forma = modo === 'pintar' && FORMAS2D.includes(A.pin.herr), h = golpe(e)
    if (modo === 'editar') { if (A.ed.recuadro) { trazo = { rec: true, ini: xy(e), fin: xy(e), suma: e.shiftKey }; tomar(e) } return }
    if (!h && !forma) return
    if (modo === 'pintar' && A.pin.herr === 'gotero') { copiar(pixelEn(h)); e.stopImmediatePropagation(); return } if (modo === 'pintar' && A.pin.herr === 'balde') { balde(h); e.stopImmediatePropagation(); return }
    let tipo = modo === 'pintar' ? A.pin.herr : A.esc.pincel; if (modo === 'esculpir') { if (e.shiftKey) tipo = 'suavizar'; else if (e.ctrlKey) tipo = { inflar: 'hundir', hundir: 'inflar' }[tipo] || tipo }
    trazo = { tipo, forma, ini: xy(e), fin: xy(e), col: S8(A.pin.color) }; tomar(e); if (forma) return
    dab0 = h.p; if (tipo === 'arrastrar') { trazo.pl = new T.Plane().setFromNormalAndCoplanarPoint(camara().getWorldDirection(new T.Vector3()), v3.fromArray(h.p).applyMatrix4(cur.malla.matrixWorld).clone()); trazo.ns = h.ns; return } aplicar(h.p, h.ns, e); mostrar()
  }
  const tomar = (e) => { orbita.enabled = false; e.stopImmediatePropagation(); try { lienzo.setPointerCapture(e.pointerId) } catch { /* puntero sintético */ } }
  function mover(e) {
    if (!cur) return
    if (trazo?.rec) { trazo.fin = xy(e); const k = sobre.width / sobre.clientWidth; limpiarSobre(); ctx.strokeStyle = '#ff5a26'; ctx.lineWidth = 2; ctx.strokeRect(trazo.ini[0] * k, trazo.ini[1] * k, (trazo.fin[0] - trazo.ini[0]) * k, (trazo.fin[1] - trazo.ini[1]) * k); return }
    if (trazo?.forma) { trazo.fin = xy(e); trazo.reg = e.shiftKey; dibujarSobre(); return }
    if (trazo?.tipo === 'arrastrar') { rayo(e); const q = rc.ray.intersectPlane(trazo.pl, new T.Vector3()); if (!q) return; q.applyMatrix4(m4.copy(cur.malla.matrixWorld).invert()); const d = [q.x - dab0[0], q.y - dab0[1], q.z - dab0[2]]; aplicar(dab0, trazo.ns, e, d); dab0 = [q.x, q.y, q.z]; mostrar(); return }
    if (modo === 'editar' || (e.buttons && !trazo)) { aro.visible = false; return }
    const h = golpe(e); aro.visible = !!h && !(modo === 'pintar' && (FORMAS2D.includes(A.pin.herr) || ['balde', 'gotero'].includes(A.pin.herr))); if (h) { const w = v3.fromArray(h.p).applyMatrix4(cur.malla.matrixWorld).clone(), n = new T.Vector3(...h.ns).transformDirection(cur.malla.matrixWorld); aro.position.copy(w); aro.lookAt(w.add(n)); aro.scale.setScalar(radio() * (modo === 'pintar' && A.pin.herr === 'lapiz' ? 0.35 : 1)) }
    if (trazo && h) { const r = (radio() / escalaM()) * (trazo.tipo === 'lapiz' ? 0.35 : 1), D = Math.hypot(h.p[0] - dab0[0], h.p[1] - dab0[1], h.p[2] - dab0[2]), paso = r * (trazo.tipo === 'lapiz' ? 0.3 : 0.22), N = Math.min(24, Math.floor(D / paso)); if (D > r * 9) { dab0 = h.p; return } for (let i = 1; i <= N; i++) aplicar(dab0.map((v, j) => v + ((h.p[j] - v) * i) / N), h.ns, e); if (N) { dab0 = h.p; mostrar() } } pedir()
  }
  function subirMouse(e) { if (!trazo) return; const t = trazo; orbita.enabled = true; if (t.rec) { limpiarSobre(); trazo = null; recuadro(t.ini, t.fin, t.suma); return } if (t.forma) { t.reg = e.shiftKey; estampar(); trazo = null; return } trazo = null; if (modo === 'esculpir') { normales(cur.M); refrescar(cur.malla.geometry, cur.M, true); pedir() } terminar() }
  lienzo.addEventListener('pointerdown', bajar, true); lienzo.addEventListener('pointermove', mover); lienzo.addEventListener('pointerup', subirMouse); lienzo.addEventListener('pointercancel', subirMouse)
  const copiar = ([r, g, b]) => { A.pin.color = '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join(''); alColor(A.pin.color) }
  return { abrir, cerrar, asentar, pivote, moverSel, soltarSel, operar, elegirEn, dibujarSel, get modo() { return modo }, get cur() { return cur }, get sel() { return { v: selV.size, t: selT.size } }, sombrear(s) { rehacer(s); pedir() }, vaciar() { selV = new Set(); selT = new Set(); dibujarSel() }, refinarTodo(f) { const { P, I } = cur.M; let s = 0; for (let i = 0; i < I.length; i += 3) s += Math.hypot(P[I[i] * 3] - P[I[i + 1] * 3], P[I[i] * 3 + 1] - P[I[i + 1] * 3 + 1], P[I[i] * 3 + 2] - P[I[i + 1] * 3 + 2]); topologia((M) => refinar(M, (s / (I.length / 3)) * f, { vueltas: 1, suave: cur.malla.geometry.userData.sombreado === 'suave' })); if (modo === 'editar') dibujarSel(); terminar(true); return cur.M.P.length / 3 } }
}
