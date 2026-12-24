import * as T from 'three'
import { crearModelo, posar, porDefecto } from '../nucleo/modelo.js'

export function bajar(nombre, datos, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(datos instanceof Blob ? datos : new Blob([datos], { type: tipo })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
export const archivo = (n) => (n || 'modelo').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'modelo'

/** GLB con texturas, huesos y animaciones. El pelo por capas es un efecto de Three.js y no entra en el formato. */
export async function hacerGLB(estado) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js'), m = await crearModelo(estado), clips = [], fuera = []
  m.grupo.traverse((o) => { if (!o.isMesh) return; if (o.material.userData?.soloVista) fuera.push(o); else for (const k of ['aLargo', 'aCapa']) if (o.geometry.attributes[k]) { o.geometry = o.geometry.clone(); o.geometry.deleteAttribute(k) } }); fuera.forEach((o) => o.removeFromParent())
  for (const [n, f] of Object.entries(m.figuras)) {
    if (!f.B) continue; const antes = f.anim
    for (const [a, d] of Object.entries(f.anims)) { f.anim = a; const N = 24, t = [], q = {}, y = []; for (let i = 0; i <= N; i++) { posar(f, (i / N) % 1); t.push((i / N) * d.dur); for (const [b, h] of Object.entries(f.B)) (q[b] ||= []).push(...h.quaternion.toArray()); y.push(...f.B[f.base || 'cadera'].position.toArray()) } clips.push(new T.AnimationClip(n + '|' + a, d.dur, [...Object.entries(q).map(([b, v]) => new T.QuaternionKeyframeTrack(f.B[b].uuid + '.quaternion', t, v)), new T.VectorKeyframeTrack(f.B[f.base || 'cadera'].uuid + '.position', t, y)])) }
    f.anim = antes; posar(f, 0)
  }
  const r = await new GLTFExporter().parseAsync(m.grupo, { binary: true, animations: clips, onlyVisible: true }); m.liberar(); return new Blob([r], { type: 'model/gltf-binary' })
}
const corto = (v) => Array.isArray(v) && typeof v[0] === 'object' ? `${v.length} (${v.map((q) => q.n).filter(Boolean).slice(0, 12).join(', ')})` : typeof v === 'number' ? +v.toFixed(3) : typeof v === 'string' ? (v.length > 60 ? '[imagen]' : v) : JSON.stringify(v)
/** Resumen en palabras: solo lo que cambia respecto de los valores de fábrica */
export function resumen(e, medidas) {
  const L = [`# ${e.nombre}`, '', `Modelo hecho en el Taller 3D. Se carga con \`crearModelo(json)\` de \`nucleo/modelo.js\`.`, medidas ? `Medidas totales: ${medidas.map((v) => v.toFixed(2)).join(' × ')} m (ancho × alto × profundidad). El frente mira a +z.` : '']
  if (e.uso) L.push(`Uso en el juego: ${e.uso}`); if (e.colision && e.colision !== 'ninguna') L.push(`Colisión: ${e.colision}`); if (e.notas) L.push('', '## Notas para implementarlo', e.notas); L.push('', '## Partes')
  for (const p of e.partes) { const d = porDefecto(p.tipo), c = Object.entries(p.params || {}).filter(([k, v]) => k !== 'malla' && k !== 'datos' && k !== 'huesos' && JSON.stringify(v) !== JSON.stringify(d[k])).map(([k, v]) => `${k}: ${corto(v)}`), q = e.partes.find((x) => x.id === p.padre); L.push(`- **${p.nombre}** (${p.tipo})${q ? `, unida a ${q.nombre}${p.hueso ? ` en el hueso ${p.hueso}` : ''}` : ''}${c.length ? ` — ${c.join(', ')}` : ''}${p.notas ? `\n  - Nota: ${p.notas}` : ''}`) }
  return L.join('\n')
}
export function paraClaude(e, medidas) { const j = JSON.stringify(e), pesado = j.length > 60000; return { pesado, texto: resumen(e, medidas) + (pesado ? `\n\nEl JSON completo pesa ${Math.round(j.length / 1024)} KB: va adjunto como \`${archivo(e.nombre)}.modelo.json\`.` : `\n\n## JSON\n\`\`\`json\n${j}\n\`\`\``) } }
