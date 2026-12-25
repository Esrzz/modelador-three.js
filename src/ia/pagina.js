// Página sin interfaz que usa herramientas/ia.mjs: carga un modelo, lo mide y le saca fotos.
// La luz es la misma del editor, así lo que ve la IA es lo que ve la persona.
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { crearModelo, posar } from '../nucleo/modelo.js'
import { hacerGLB } from '../editor/exportar.js'

const R = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping
const S = new T.Scene(); S.background = new T.Color('#cfd6da'); S.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture; S.environmentIntensity = 0.55
const sol = new T.DirectionalLight('#fff', 2.4); sol.position.set(3, 6, 5); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.normalBias = 0.01; sol.shadow.bias = -0.0003; S.add(sol, sol.target)
const piso = new T.Mesh(new T.PlaneGeometry(60, 60), new T.ShadowMaterial({ opacity: 0.22 })); piso.rotation.x = -Math.PI / 2; piso.position.y = -0.001; piso.receiveShadow = true; S.add(piso)
const DIR = { frente: [0, 0, 1], atras: [0, 0, -1], costado: [1, 0, 0], derecha: [-1, 0, 0], tres: [0.65, 0.18, 0.9], tresD: [-0.65, 0.18, 0.9], atras3: [-0.65, 0.18, -0.9], arriba: [0, 1, 0.001], abajo: [0, -1, 0.001] }
let m = null, ms = 0
const caja = (o) => { S.updateMatrixWorld(true); o.traverse((q) => { if (q.isSkinnedMesh) q.boundingBox = q.boundingSphere = null }); return new T.Box3().setFromObject(o) }
const redondo = (v) => v.map((x) => +x.toFixed(3))

/** "cabeza", "manoD", "Pistola", "cabeza:0.15" (radio en metros), "0,1.4,0:0.3" o "todo" */
function encuadre(zona) {
  const [q, r] = zona.split(':'), c = caja(m.grupo)
  if (q === 'todo') return { c: c.getCenter(new T.Vector3()), t: c.getSize(new T.Vector3()) }
  const t = (d) => { const x = r ? +r * 2 : d; return new T.Vector3(x, x, x) }
  if (/^-?[\d.]+,/.test(q)) return { c: new T.Vector3(...q.split(',').map(Number)), t: t(0.5) }
  if (m.partes[q]) { const b = caja(m.partes[q]); return b.isEmpty() ? { c: m.partes[q].getWorldPosition(new T.Vector3()), t: t(0.4) } : { c: b.getCenter(new T.Vector3()), t: r ? t() : b.getSize(new T.Vector3()) } }
  for (const f of Object.values(m.figuras)) if (f.B?.[q]) { const p = f.B[q].getWorldPosition(new T.Vector3()); if (q === 'cabeza') p.y += 0.06; if (/^mano/.test(q)) p.y -= 0.07; return { c: p, t: t({ cabeza: 0.34, pecho: 0.7, cadera: 0.6 }[q] || 0.35) } }
  throw new Error(`No encuentro la zona "${q}". Usá "todo", el nombre de una parte, un hueso o "x,y,z:radio"`)
}
window.ia = {
  async cargar(json, calidad = 1) { m?.liberar(); const t = performance.now(); m = await crearModelo(json, { calidad }); ms = Math.round(performance.now() - t); S.add(m.grupo); return this.info() },
  info() {
    const c = caja(m.grupo), t = c.getSize(new T.Vector3()); let total = 0, dibujos = 0; const partes = {}
    for (const [n, o] of Object.entries(m.partes)) { let k = 0; const mallas = {}; const ver = (q) => { if (q !== o && Object.values(m.partes).includes(q)) return; if (q.isMesh) { const x = (q.geometry.index?.count ?? q.geometry.attributes.position.count) / 3; k += x; dibujos++; mallas[q.name || 'malla'] = (mallas[q.name || 'malla'] || 0) + x } q.children.forEach(ver) }; ver(o); total += k; partes[n] = { triangulos: k, ...(Object.keys(mallas).length > 1 ? { mallas } : {}) } }
    const huesos = {}; for (const [n, f] of Object.entries(m.figuras)) if (f.pos) huesos[n] = Object.fromEntries(Object.entries(f.pos).map(([k, p]) => [k, redondo(p)]))
    return { medidas: redondo(t.toArray()), desde: redondo(c.min.toArray()), hasta: redondo(c.max.toArray()), triangulos: total, dibujos, milisegundos: ms, partes, animaciones: Object.fromEntries(Object.keys(m.figuras).map((n) => [n, m.animaciones(n)])), huesos }
  },
  /** Una imagen con varias vistas en cuadrícula */
  foto({ vistas = ['frente', 'costado', 'atras', 'tres'], zonas = ['todo'], ancho = 700, alto = 900, anim = '', f = 0, malla = false, columnas = 0 }) {
    for (const [n, g] of Object.entries(m.figuras)) if (g.B && anim) { if (anim !== 'ninguna' && !g.anims[anim]) throw new Error(`"${n}" no tiene la animación "${anim}". Tiene: ${Object.keys(g.anims).join(', ')}`); g.anim = anim }
    const F = [f].flat(), poner = (t) => { for (const g of Object.values(m.figuras)) if (g.B && anim) posar(g, t); m.grupo.updateMatrixWorld(true) }; poner(F[0])
    m.grupo.traverse((o) => { if (o.material && 'wireframe' in o.material) o.material.wireframe = malla })
    const L = zonas.flatMap((z) => vistas.flatMap((v) => F.map((t) => [z, v, t]))), col = columnas || (zonas.length > 1 && vistas.length > 1 ? vistas.length : Math.min(4, L.length)), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = col * ancho; c.height = Math.ceil(L.length / col) * alto; R.setPixelRatio(1); R.setSize(ancho, alto)
    const cam = new T.PerspectiveCamera(24, ancho / alto, 0.01, 200)
    L.forEach(([z, v, t], i) => {
      if (F.length > 1) poner(t)
      const e = encuadre(z), d = DIR[v] ? new T.Vector3(...DIR[v]) : new T.Vector3(...v.split(',').map(Number)); if (![d.x, d.y, d.z].every(Number.isFinite)) throw new Error(`No conozco la vista "${v}". Hay: ${Object.keys(DIR).join(', ')} o "x,y,z"`); d.normalize()
      const lado = Math.abs(d.x) * e.t.z + Math.hypot(d.z, d.y > 0.9 ? 1 : 0) * e.t.x, sube = e.t.y * (1 - Math.abs(d.y)) + e.t.z * Math.abs(d.y), k = 2 * Math.tan((cam.fov * Math.PI) / 360), D = Math.max((sube * 1.08) / k, (lado * 1.08) / (k * cam.aspect)) + (z === 'todo' ? Math.hypot(e.t.x, e.t.z) * 0.8 : 0)
      cam.position.copy(e.c).addScaledVector(d, D); cam.lookAt(e.c); const w = Math.max(0.35, caja(m.grupo).getSize(new T.Vector3()).length() * 0.6, 0.35), s = z === 'todo' ? w : Math.max(0.25, e.t.length() * 0.8); sol.target.position.copy(e.c); sol.position.copy(e.c).add(new T.Vector3(3, 6, 5).normalize().multiplyScalar(12)); Object.assign(sol.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 40 }); sol.shadow.camera.updateProjectionMatrix(); sol.shadow.normalBias = s * 0.004
      R.render(S, cam); const X = (i % col) * ancho, Y = Math.floor(i / col) * alto; g.drawImage(R.domElement, X, Y); g.font = '600 15px sans-serif'; g.fillStyle = '#223'; g.fillText(`${z} · ${v}${F.length > 1 ? ' · ' + t : ''}`, X + 10, Y + 22)
    })
    return c.toDataURL('image/png')
  },
  async glb(json) { const b = await hacerGLB(json), r = new FileReader(); return new Promise((ok) => { r.onload = () => ok(r.result); r.readAsDataURL(b) }) }
}
window.iaLista = true
