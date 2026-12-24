// Guarda los modelos en este navegador (IndexedDB). Si no se puede, el editor sigue andando.
const abrir = () => new Promise((ok, mal) => { const r = indexedDB.open('taller-3d', 1); r.onupgradeneeded = () => r.result.createObjectStore('modelos', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error) })
const con = async (modo, f) => { const db = await abrir(); return new Promise((ok, mal) => { const t = db.transaction('modelos', modo), r = f(t.objectStore('modelos')); t.oncomplete = () => { ok(r.result); db.close() }; t.onerror = () => mal(t.error) }) }
export const guardar = (m) => con('readwrite', (s) => s.put(m))
export const listar = async () => (await con('readonly', (s) => s.getAll())).sort((a, b) => b.fecha - a.fecha)
export const leer = (id) => con('readonly', (s) => s.get(id))
export const borrar = (id) => con('readwrite', (s) => s.delete(id))
