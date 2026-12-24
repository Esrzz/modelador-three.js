// Mallas guardadas dentro del JSON: posiciones de 16 bits, color de 8 bits, todo en base64.
import * as T from 'three'
const aB64 = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s) }
const deB64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer }

export function guardarMalla(g) {
  const p = g.attributes.position, n = p.count, caja = new T.Box3().setFromBufferAttribute(p), t = caja.getSize(new T.Vector3()), q = new Uint16Array(n * 3), c = new Uint8Array(n * 3), k = g.attributes.color
  for (let i = 0; i < n; i++) {
    q[i * 3] = ((p.getX(i) - caja.min.x) / (t.x || 1)) * 65535; q[i * 3 + 1] = ((p.getY(i) - caja.min.y) / (t.y || 1)) * 65535; q[i * 3 + 2] = ((p.getZ(i) - caja.min.z) / (t.z || 1)) * 65535
    c[i * 3] = k ? Math.sqrt(Math.min(1, Math.max(0, k.getX(i)))) * 255 : 255; c[i * 3 + 1] = k ? Math.sqrt(Math.min(1, Math.max(0, k.getY(i)))) * 255 : 255; c[i * 3 + 2] = k ? Math.sqrt(Math.min(1, Math.max(0, k.getZ(i)))) * 255 : 255
  }
  return { n, min: caja.min.toArray(), tam: t.toArray(), pos: aB64(q), col: aB64(c), idx: aB64(new Uint32Array(g.index.array)) }
}
export function leerMalla(d) {
  const q = new Uint16Array(deB64(d.pos)), c = new Uint8Array(deB64(d.col)), p = new Float32Array(d.n * 3), k = new Float32Array(d.n * 3)
  for (let i = 0; i < d.n * 3; i++) { p[i] = d.min[i % 3] + (q[i] / 65535) * d.tam[i % 3]; k[i] = (c[i] / 255) ** 2 }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(k, 3)); g.setIndex(new T.BufferAttribute(new Uint32Array(deB64(d.idx)), 1)); g.computeVertexNormals(); return g
}
/** Junta todas las mallas de un objeto en una sola, con el color de cada material puesto por vértice */
export function fundir(obj) {
  obj.updateWorldMatrix(true, true)
  const inv = obj.matrixWorld.clone().invert(), pos = [], col = [], idx = [], v = new T.Vector3(), m4 = new T.Matrix4()
  obj.traverse((o) => {
    if (!o.isMesh || o.material.userData?.soloVista || !o.visible || o.userData.ayuda) return
    const g = o.geometry, p = g.attributes.position, c = g.attributes.color, b = pos.length / 3, k = o.material.color || new T.Color('#fff'); m4.multiplyMatrices(inv, o.matrixWorld); const inv0 = m4.determinant() < 0
    for (let i = 0; i < p.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(m4); pos.push(v.x, v.y, v.z); col.push(k.r * (c ? c.getX(i) : 1), k.g * (c ? c.getY(i) : 1), k.b * (c ? c.getZ(i) : 1)) }
    const I = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i)
    for (let i = 0; i < I.length; i += 3) inv0 ? idx.push(b + I[i], b + I[i + 2], b + I[i + 1]) : idx.push(b + I[i], b + I[i + 1], b + I[i + 2])
  })
  return soldar(pos, col, idx)
}
/** Une los vértices repetidos para que el pincel no abra grietas */
export function soldar(pos, col, idx) {
  const mapa = new Map(), P = [], C = [], nuevo = new Uint32Array(pos.length / 3)
  for (let i = 0; i < nuevo.length; i++) { const k = `${Math.round(pos[i * 3] * 20000)},${Math.round(pos[i * 3 + 1] * 20000)},${Math.round(pos[i * 3 + 2] * 20000)}`; let j = mapa.get(k); if (j === undefined) { j = P.length / 3; mapa.set(k, j); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); C.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]) } nuevo[i] = j }
  const I = []; for (let i = 0; i < idx.length; i += 3) { const a = nuevo[idx[i]], b = nuevo[idx[i + 1]], c = nuevo[idx[i + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c) }
  return hacer(P, C, I)
}
const hacer = (P, C, I) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g }
/** Parte los triángulos más largos que "max" hasta llegar al detalle pedido (tope de vértices para no trabar) */
export function refinar(g, max, tope = 90000) {
  let P = Array.from(g.attributes.position.array), C = Array.from(g.attributes.color.array), I = Array.from(g.index.array), N = Array.from(g.attributes.normal.array)
  for (let v = 0; v < 7 && P.length / 3 < tope; v++) {
    const med = new Map(), O = []; let hubo = false
    const largo = (a, b) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2])
    const m = (a, b) => { if (largo(a, b) <= max) return -1; const k = a < b ? a * 4294967 + b : b * 4294967 + a; let j = med.get(k); if (j === undefined) { j = P.length / 3; const A = a * 3, B = b * 3, sua = N[A] * N[B] + N[A + 1] * N[B + 1] + N[A + 2] * N[B + 2] > 0.55 // los cantos vivos no se redondean
      const d = [P[B] - P[A], P[B + 1] - P[A + 1], P[B + 2] - P[A + 2]], da = d[0] * N[A] + d[1] * N[A + 1] + d[2] * N[A + 2], db = d[0] * N[B] + d[1] * N[B + 1] + d[2] * N[B + 2], n = [N[A] + N[B], N[A + 1] + N[B + 1], N[A + 2] + N[B + 2]], l = Math.hypot(...n) || 1
      for (let q = 0; q < 3; q++) { P.push((P[A + q] + P[B + q]) / 2 + (sua ? (db * N[B + q] - da * N[A + q]) * 0.125 : 0)); C.push((C[A + q] + C[B + q]) / 2); N.push(n[q] / l) } med.set(k, j) } hubo = true; return j }
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2], x = m(a, b), y = m(b, c), z = m(c, a), k = (x >= 0) + (y >= 0) + (z >= 0)
      if (!k) O.push(a, b, c)
      else if (k === 3) O.push(a, x, z, x, b, y, z, y, c, x, y, z)
      else if (k === 1) x >= 0 ? O.push(a, x, c, x, b, c) : y >= 0 ? O.push(a, b, y, a, y, c) : O.push(a, b, z, z, b, c)
      else x < 0 ? O.push(a, b, y, a, y, z, z, y, c) : y < 0 ? O.push(a, x, z, x, b, c, x, c, z) : O.push(a, x, c, x, y, c, x, b, y)
    }
    I = O; if (!hubo) break
  }
  return hacer(P, C, I)
}
