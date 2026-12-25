// Abre Chrome o Edge sin ventana y le habla por el protocolo de depuración. Sin dependencias extra.
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..'), P = process.env
const LUGARES = [P.NAVEGADOR, ...[P.ProgramFiles, P['ProgramFiles(x86)'], P.LOCALAPPDATA].filter(Boolean).flatMap((d) => [join(d, 'Google/Chrome/Application/chrome.exe'), join(d, 'Microsoft/Edge/Application/msedge.exe')]), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge']
const espera = (ms) => new Promise((r) => setTimeout(r, ms))

export async function abrirPagina() {
  const exe = LUGARES.find((l) => l && existsSync(l)); if (!exe) throw new Error('No encontré Chrome ni Edge. Indicá la ruta en la variable NAVEGADOR')
  const vite = await createServer({ root: RAIZ, logLevel: 'error', server: { port: 5199, strictPort: false, hmr: false, watch: null } }); await vite.listen()
  const dir = mkdtempSync(join(tmpdir(), 'taller-ia-')), p = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' })
  const errores = []; let ws
  const cerrar = async () => { try { ws?.send(JSON.stringify({ id: 999999, method: 'Browser.close' })) } catch { /* ya cerrado */ } await Promise.race([new Promise((r) => (p.exitCode !== null ? r() : p.once('exit', r))), espera(3000)]); if (p.exitCode === null) p.kill(); await vite.close(); for (let i = 0; i < 5; i++) try { rmSync(dir, { recursive: true, force: true }); break } catch { await espera(200) } }
  try {
    const arch = join(dir, 'DevToolsActivePort'); for (let i = 0; i < 100 && !existsSync(arch); i++) await espera(100)
    const puerto = readFileSync(arch, 'utf8').split('\n')[0], t = (await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()).find((q) => q.type === 'page')
    ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((ok, mal) => { ws.onopen = ok; ws.onerror = () => mal(new Error('No pude conectarme al navegador')) })
    let n = 0; const pend = new Map()
    ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id) } else if (d.method === 'Runtime.exceptionThrown') errores.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); else if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type)) errores.push(d.params.args.map((a) => a.value ?? a.description).join(' ')) }
    const pedir = (method, params = {}) => new Promise((ok) => { pend.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })) })
    const evaluar = async (expression) => { const r = await pedir('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.error) throw new Error(r.error.message); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.split('\n').slice(0, 4).join('\n') || r.result.exceptionDetails.text); return r.result.result.value }
    await pedir('Runtime.enable'); await pedir('Page.enable'); await pedir('Page.navigate', { url: `http://localhost:${vite.config.server.port === undefined ? 5199 : vite.httpServer.address().port}/ia.html` })
    for (let i = 0; ; i++) { if (await evaluar('window.iaLista === true').catch(() => false)) break; if (i > 200) throw new Error('La página no terminó de cargar.\n' + errores.join('\n')); await espera(100) }
    return { errores, evaluar, llamar: (f, ...a) => evaluar(`window.ia.${f}(${a.map((x) => JSON.stringify(x)).join(',')})`), cerrar }
  } catch (e) { await cerrar(); throw e }
}
