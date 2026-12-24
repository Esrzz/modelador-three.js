// Pinceles sobre una malla: mover arcilla y pintar por vértice.
import * as T from 'three'
export const PINCELES = { inflar: 'Agregar', hundir: 'Hundir', suavizar: 'Suavizar', aplanar: 'Aplanar', arrastrar: 'Arrastrar', pellizcar: 'Pellizcar', pintar: 'Pintar' }
export const ajustes = { pincel: 'inflar', radio: 0.12, fuerza: 0.4, simetria: true, color: '#c23b3f' }

export function crearEscultor({ lienzo, camara, escena, orbita, alTerminar, pedir }) {
  let malla = null, vecinos = null, activo = false, base = null, antes = null
  const rayo = new T.Raycaster(), m = new T.Vector2(), aro = new T.Mesh(new T.RingGeometry(0.96, 1, 48), new T.MeshBasicMaterial({ color: '#ff5a26', depthTest: false, transparent: true, side: T.DoubleSide })); aro.visible = false; aro.renderOrder = 99; aro.userData.ayuda = true; escena.add(aro)
  const usar = (o) => {
    malla = o; aro.visible = false; vecinos = null; if (!o) return
    const g = o.geometry, n = g.attributes.position.count, I = g.index.array, c = new Uint32Array(n + 1); for (const i of I) c[i + 1] += 2; for (let i = 0; i < n; i++) c[i + 1] += c[i]
    const v = new Uint32Array(I.length * 2), k = c.slice(); for (let i = 0; i < I.length; i += 3) for (let j = 0; j < 3; j++) { const a = I[i + j]; v[k[a]++] = I[i + ((j + 1) % 3)]; v[k[a]++] = I[i + ((j + 2) % 3)] } vecinos = { c, v }
  }
  const golpe = (e) => { const r = lienzo.getBoundingClientRect(); m.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); rayo.setFromCamera(m, camara()); malla.geometry.computeBoundingSphere(); return rayo.intersectObject(malla, false)[0] }
  const aplicar = (p, nor, delta) => {
    const g = malla.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, s = malla.getWorldScale(new T.Vector3()), R = ajustes.radio / ((Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.z)) / 3), R2 = R * R, k = ajustes.fuerza, tipo = ajustes.pincel, col = new T.Color(ajustes.color), q = [], v = new T.Vector3()
    for (let i = 0; i < P.count; i++) { const x = P.getX(i) - p.x, y = P.getY(i) - p.y, z = P.getZ(i) - p.z, d = x * x + y * y + z * z; if (d < R2) { const t = 1 - d / R2; q.push(i, t * t) } }
    if (tipo === 'suavizar') { const A = P.array, out = []; for (let j = 0; j < q.length; j += 2) { const i = q[j]; let x = 0, y = 0, z = 0; const a = vecinos.c[i], b = vecinos.c[i + 1]; for (let w = a; w < b; w++) { const o = vecinos.v[w] * 3; x += A[o]; y += A[o + 1]; z += A[o + 2] } const n = b - a || 1; out.push(x / n, y / n, z / n) } for (let j = 0; j < q.length; j += 2) { const i = q[j], w = q[j + 1] * Math.min(1, k * 1.2), o = (j / 2) * 3; P.setXYZ(i, P.getX(i) + (out[o] - P.getX(i)) * w, P.getY(i) + (out[o + 1] - P.getY(i)) * w, P.getZ(i) + (out[o + 2] - P.getZ(i)) * w) } }
    else for (let j = 0; j < q.length; j += 2) {
      const i = q[j], w = q[j + 1]; v.fromBufferAttribute(P, i)
      if (tipo === 'inflar' || tipo === 'hundir') { const f = (tipo === 'inflar' ? 1 : -1) * w * k * R * 0.09; v.x += (N.getX(i) * 0.5 + nor.x * 0.5) * f; v.y += (N.getY(i) * 0.5 + nor.y * 0.5) * f; v.z += (N.getZ(i) * 0.5 + nor.z * 0.5) * f }
      else if (tipo === 'aplanar') v.addScaledVector(nor, -(v.x - p.x) * nor.x * w * k * 0.5 - (v.y - p.y) * nor.y * w * k * 0.5 - (v.z - p.z) * nor.z * w * k * 0.5)
      else if (tipo === 'pellizcar') v.lerp(p, w * k * 0.09)
      else if (tipo === 'arrastrar') v.addScaledVector(delta, w)
      else if (tipo === 'pintar') { const a = Math.min(1, w * k * 1.4); C.setXYZ(i, C.getX(i) + (col.r - C.getX(i)) * a, C.getY(i) + (col.g - C.getY(i)) * a, C.getZ(i) + (col.b - C.getZ(i)) * a); continue }
      P.setXYZ(i, v.x, v.y, v.z)
    }
    if (tipo === 'pintar') C.needsUpdate = true; else P.needsUpdate = true
  }
  const trazo = (p, n, d = new T.Vector3()) => { aplicar(p, n, d); if (ajustes.simetria && Math.abs(p.x) > ajustes.radio * 0.05) aplicar(new T.Vector3(-p.x, p.y, p.z), new T.Vector3(-n.x, n.y, n.z), new T.Vector3(-d.x, d.y, d.z)); if (ajustes.pincel !== 'pintar') malla.geometry.computeVertexNormals(); pedir() }
  const plano = new T.Plane()
  lienzo.addEventListener('pointermove', (e) => {
    if (!malla) return
    if (activo && ajustes.pincel === 'arrastrar') { golpe(e); const q = rayo.ray.intersectPlane(plano, new T.Vector3()); if (!q) return; const l = malla.worldToLocal(q.clone()); trazo(base.p, base.n, l.clone().sub(antes)); base.p.add(l.clone().sub(antes)); antes = l; return }
    const h = golpe(e); aro.visible = !!h; if (h) { const n = h.face.normal.clone().transformDirection(malla.matrixWorld); aro.position.copy(h.point); aro.lookAt(h.point.clone().add(n)); aro.scale.setScalar(ajustes.radio); if (activo) trazo(malla.worldToLocal(h.point.clone()), h.face.normal.clone()) } pedir()
  })
  lienzo.addEventListener('pointerdown', (e) => { if (!malla || e.button !== 0) return; const h = golpe(e); if (!h) return; activo = true; orbita.enabled = false; lienzo.setPointerCapture(e.pointerId); const p = malla.worldToLocal(h.point.clone()); base = { p, n: h.face.normal.clone() }; antes = p.clone(); plano.setFromNormalAndCoplanarPoint(camara().getWorldDirection(new T.Vector3()), h.point); if (ajustes.pincel !== 'arrastrar') trazo(p, base.n) }, true)
  const fin = () => { if (!activo) return; activo = false; orbita.enabled = true; alTerminar(malla) }
  lienzo.addEventListener('pointerup', fin); lienzo.addEventListener('pointercancel', fin)
  return { usar, get malla() { return malla } }
}
