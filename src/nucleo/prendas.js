// Prendas y equipo de una persona, descritos con formas (ver esculpido.js). Calzan sobre el cuerpo y siguen a sus huesos.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { geoCampo, normalEn, un } from './campo.js'
import { compilar, colorear, claveMaterial, materialEsculpido, conUV, marchar, geoCalco } from './esculpido.js'
import { materialCalco } from './relieves.js'

/** c: { zonas: { torso: [f, lo, hi]... }, craneo, cara, marco(origen, lado), hueso(origen, lado), pesos, arrugas } */
export function crearPrendas(lista, c, calidad = 1) {
  const reg = {}, grupos = new Map(), calcos = [], esperas = [], tapan = [], lados = (p) => (p.espejo ? [1, -1] : [0])
  const cuerpoBase = (s) => { const de = [s.de || 'torso'].flat(), F = de.map((n) => { if (!c.zonas[n]) throw new Error(`No existe la zona del cuerpo "${n}"`); return c.zonas[n][0] }), k = s.mezcla ?? 0.035, ar = s.arrugas || 0; return (x, y, z) => { let d = F[0](x, y, z); for (let i = 1; i < F.length; i++) d = un(d, F[i](x, y, z), k); return ar && d < 0.045 && d > -0.02 ? d - ar * c.arrugas(x, y, z) : d } }
  const busca = (n, lado) => { if (n === 'cuerpo') return cuerpoBase({ de: ['torso', 'brazos', 'piernas'] }); const r = reg[n]; if (!r) throw new Error(`No existe la prenda "${n}" (tiene que estar antes en la lista)`); return (r[lado] || r[0] || ((x, y, z) => Math.min(r[1](x, y, z), r[-1](x, y, z)))) }
  for (const p of lista) for (const lado of lados(p)) {
    const B = c.marco(p.origen, lado), marcos = [], ap = p.apoyar
    if (!ap) marcos.push(B); else for (const e of Array.isArray(ap.en[0]) ? ap.en : [ap.en]) {
      const f = busca(ap.sobre, lado), hac = new T.Vector3(...(ap.hacia || [0, 0, -1])).normalize(), ini = new T.Vector3(e[0], e[1], e[2] || 0).addScaledVector(hac, -(ap.desde ?? 0.3)).applyMatrix4(B), dir = hac.clone().transformDirection(B), t = marchar(f, ini.toArray(), dir.toArray(), 0.9)
      if (t === null) throw new Error(`"${p.n}": no hay superficie de "${ap.sobre}" en [${e.join(', ')}]`)
      const q = ini.addScaledVector(dir, t), z = normalEn(f, q.x, q.y, q.z, 0.007), y = new T.Vector3(0, 1, 0).transformDirection(B); if (Math.abs(y.dot(z)) > 0.9) y.set(0, 0, 1).transformDirection(B); y.addScaledVector(z, -y.dot(z)).normalize(); const x = new T.Vector3().crossVectors(y, z); if (B.determinant() < 0) x.negate()
      marcos.push(new T.Matrix4().makeBasis(x, y, z).setPosition(q).multiply(new T.Matrix4().makeRotationZ(ap.giro || 0)).multiply(new T.Matrix4().makeTranslation(0, 0, -(ap.hundir || 0))))
    }
    for (const M of marcos) {
      const e = M.elements, inv = M.clone().invert(), i = inv.elements, esc = new T.Vector3().setFromMatrixColumn(M, 0).length(), hu = c.hueso(p.origen || 'pecho', lado), rig = { i: [hu, 0, 0, 0], w: [1, 0, 0, 0] }
      const fuera = (F) => (x, y, z) => F(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]) / esc
      const pesos = (x, y, z) => (p.rigido ? rig : c.pesos(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]))
      if (p.calco) {
        const f = ap ? busca(ap.sobre, lado) : c.zonas.torso[0], g = geoCalco(p.calco, M, f), a = g.attributes.position, si = new Uint16Array(a.count * 4), sw = new Float32Array(a.count * 4); for (let k = 0; k < a.count; k++) { const w = p.rigido ? rig : c.pesos(a.getX(k), a.getY(k), a.getZ(k)); si.set(w.i, k * 4); sw.set(w.w, k * 4) }
        g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)); const q = materialCalco(p.calco, ...p.calco.tam); esperas.push(q.lista); calcos.push({ n: p.n, g, m: q.m }); continue
      }
      const cajaDe = (lo, hi, m) => { const b = new T.Box3(new T.Vector3(...lo).subScalar(m), new T.Vector3(...hi).addScalar(m)).applyMatrix4(inv); return [b.min.toArray(), b.max.toArray()] }
      const C = compilar(p.formas, p.color, {
        arrugas: () => fuera(c.arrugas),
        cuerpo: (s) => { const de = [s.de || 'torso'].flat(), m = 0.03, cj = de.map((n) => { if (!c.zonas[n]) throw new Error(`No existe la zona del cuerpo "${n}"`); return cajaDe(c.zonas[n][1], c.zonas[n][2], m) }); return [fuera(cuerpoBase(s)), [0, 1].map((q) => [0, 1, 2].map((k) => Math[q ? 'max' : 'min'](...cj.map((b) => b[q][k]))))] },
        prenda: (s) => { const f = busca(s.n, lado), r = reg[s.n]; return [fuera(f), cajaDe(r.lo, r.hi, 0.01)] }
      })
      const F = (x, y, z) => C.f(i[0] * x + i[4] * y + i[8] * z + i[12], i[1] * x + i[5] * y + i[9] * z + i[13], i[2] * x + i[6] * y + i[10] * z + i[14]) * esc
      const r = (reg[p.n] ||= { lo: [9, 9, 9], hi: [-9, -9, -9] }), antes = r[lado]; r[lado] = antes ? (x, y, z) => Math.min(antes(x, y, z), F(x, y, z)) : F
      { const b = new T.Box3(new T.Vector3(...C.lo), new T.Vector3(...C.hi)).applyMatrix4(M); r.lo = r.lo.map((v, k) => Math.min(v, b.min.getComponent(k))); r.hi = r.hi.map((v, k) => Math.max(v, b.max.getComponent(k))) }
      const sobre = [...p.formas.filter((s) => s.forma === 'prenda' && (s.op || 'sumar') === 'sumar').map((s) => s.n), ...(ap && ap.sobre !== 'cuerpo' ? [ap.sobre] : [])].map((n) => busca(n, lado))
      if (p.tapa) tapan.push(F); if (p.oculta) continue
      const h = Math.max(0.0008, Math.min((p.detalle || 0.005) * calidad, p.detalleMax || 1)), aire = h * 3; let g = geoCampo(C.f, h, C.lo.map((v) => v - aire), C.hi.map((v) => v + aire), { pesos, color: colorear(C, p, h), margen: 4.5, tapado: sobre.length || tapan.length ? (x, y, z) => { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14]; for (const w of sobre) if (w(X, Y, Z) < -0.0016) return true; for (const w of tapan) if (w !== F && w(X, Y, Z) < -0.0016) return true; return false } : null })
      if (!g.index?.count) { console.warn(`La prenda "${p.n}" quedó vacía: revisá sus formas`); continue }
      g.applyMatrix4(M); if (M.determinant() < 0) { const I = g.index.array; for (let k = 0; k < I.length; k += 3) [I[k + 1], I[k + 2]] = [I[k + 2], I[k + 1]] }
      g = conUV(g, p); const k = claveMaterial(p); if (!grupos.has(k)) grupos.set(k, { p, gs: [], n: [] }); const G = grupos.get(k); G.gs.push(g); G.n.push(p.n)
    }
  }
  const mallas = [...grupos.values()].map(({ p, gs, n }) => ({ n: [...new Set(n)].join(' + '), g: gs.length > 1 ? mergeGeometries(gs) : gs[0], m: materialEsculpido(p) }))
  return { mallas: [...mallas, ...calcos], tapa: tapan.length ? (x, y, z) => Math.min(...tapan.map((f) => f(x, y, z))) : null, lista: Promise.all(esperas) }
}
