#!/usr/bin/env bun
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { BrokerClient } from './shared/broker-client.ts'
import { brokerUrl } from './shared/broker-url.ts'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { perfil, type Modo } from './equipo-modos.ts'

import { attach, chat, secret } from './equipo-chat.ts'

import { banner, statusText, summary, terminalFeed, finalText, lastReport, safe } from './equipo-vista.ts'
const args = process.argv.slice(2)
const detail = args[0] === '--ultimo' && args[1] === '--todo'
if (detail) args.pop()
if (args[0] === '--chat') {
  try {
    await attach(args[1])
  } catch (e) {
    console.error((e as Error).message)
    process.exitCode = 1
  }
  process.exit(process.exitCode || 0)
}
let modo: Modo | undefined
let forceCode = false,
  viaAgy = false,
  preview = false
const fail = (msg: string): never => {
  console.error(msg + ' Consulta equipo --help.')
  process.exit(2)
}
while (args[0]?.startsWith('-')) {
  const flag = args[0]
  if (['--ultimo', '--estado', '--panel', '--help', '-h'].includes(flag)) {
    if (args.length > 1) fail('Opción inesperada tras ' + flag + '.')
    break
  }
  args.shift()
  if (flag === '--') break
  if (flag === '--claude-code') forceCode = true
  else if (flag === '--claude-agy') viaAgy = true
  else if (flag === '--ver') preview = true
  else if (['--auto', '--max', '--rapido', '--rápido', '--normal'].includes(flag)) {
    if (modo) fail('Elige un único modo.')
    modo = flag.slice(2).replace('á', 'a') as Modo
  } else fail('Opción desconocida ' + flag + '.')
}
if (viaAgy && forceCode) fail('Elige una sola conexión para Claude.')
modo ??= 'normal'
let task = args.join(' ').trim()
const home = os.homedir()
const base = path.join(home, '.local', 'share', 'equipo-cli', 'sesiones')
const recentFolder = path.join(base, 'ultima-carpeta.json')
const defaultFolder = path.join(home, 'Documents', 'Equipo')
function suggestedFolder() {
  if (!inHome) return process.cwd()
  if (!fs.existsSync(recentFolder)) return defaultFolder
  try {
    const saved = JSON.parse(fs.readFileSync(recentFolder, 'utf8'))
    if (
      typeof saved === 'string' &&
      path.isAbsolute(saved) &&
      ![home, '/'].includes(saved) &&
      fs.realpathSync(saved) === saved &&
      fs.statSync(saved).isDirectory()
    ) {
      return saved
    }
  } catch {}
  console.log('La última carpeta ya no está disponible. Elige otra carpeta.')
  return defaultFolder
}
function rememberFolder(folder: string) {
  const temp = recentFolder + '.' + crypto.randomUUID()
  try {
    fs.writeFileSync(temp, JSON.stringify(folder), { mode: 0o600, flag: 'wx' })
    fs.renameSync(temp, recentFolder)
  } catch {
    console.error('No se pudo guardar la carpeta para la próxima vez.')
  }
}
const inHome = process.cwd() === home || process.cwd() === '/'
const interactive =
  !task || (inHome && !preview && !['--ultimo', '--estado', '--panel', '--help', '-h'].includes(task))
if (process.stdin.isTTY && interactive) {
  console.log(banner(modo))
  console.log('Intro para repetir carpeta o indica otra ruta de proyecto.')
  console.log('El equipo podrá editar archivos y ejecutar comandos en el proyecto.')
  const suggested = suggestedFolder()
  let selected = ''
  while (!selected) {
    const line = prompt('Carpeta', suggested)
    if (line === null) process.exit(0)
    let folder = line.trim()
    if (
      (folder.startsWith("'") && folder.endsWith("'")) ||
      (folder.startsWith('"') && folder.endsWith('"'))
    )
      folder = folder.slice(1, -1)
    folder = folder.replace(/\\(.)/g, '$1').replace(/^~(?=\/|$)/, home)
    if (!folder) folder = suggested
    folder = path.resolve(folder)
    if (folder === defaultFolder && suggested === defaultFolder && inHome && !fs.existsSync(folder)) {
      selected = folder
      break
    }
    try {
      if (!fs.statSync(folder).isDirectory()) throw Error()
      folder = fs.realpathSync(folder)
      if ([home, '/'].includes(folder)) throw Error()
      selected = folder
    } catch {
      console.log('Elige una carpeta de proyecto existente.')
    }
  }
  if (selected !== suggested) console.log('Proyecto · ' + selected)
  if (!task) task = prompt('¿Qué quieres que hagan los tres?')?.trim() || ''
  if (!task) process.exit(0)
  if (!preview) {
    if (selected === defaultFolder && !fs.existsSync(selected)) fs.mkdirSync(selected, { recursive: true })
    process.chdir(selected)
  }
}
const cwd = process.cwd()
if (!task || ['--help', '-h'].includes(args[0] ?? '')) {
  console.log(`Uso en Terminal
  equipo --conectar              Inicia sesión en las tres herramientas.
  equipo --doctor                Comprueba las sesiones sin mostrar cuentas.
  equipo                         Modo normal. Pregunta por carpeta y tarea.
  equipo --auto                  Ajusta Codex y Gemini según el encargo.
  equipo --max                   Astra Ultra, Claude Opus y Gemini Neon XHigh.
  equipo --rapido                Sol y Gemini Neon en nivel bajo. Claude sigue en alto.
  equipo --auto --ver "tarea"    Muestra la selección sin iniciar los agentes.
  equipo "Describe la tarea común o indica qué parte hará cada agente"
  equipo --claude-code "Tarea con Claude Code"
  equipo --claude-agy "Tarea con Claude desde Antigravity"
  equipo --chat                  Escribir a un equipo en marcha desde otra pestaña.
  equipo --estado
  equipo --panel
  equipo --ultimo                Entregas y respuestas. Añade --todo para ver la coordinación.

Desde tu carpeta personal, Intro reutiliza el último proyecto. Si ya estás en otra carpeta, se propone esa.
ChatGPT (Codex), Claude y Antigravity trabajan en paralelo.
Claude usa Opus 5.6 en alto en todos los modos. Sin acceso a ese modelo el equipo no arranca.
Mientras trabajan, escribe y pulsa Intro. Con @codex, @claude o @antigravity escribes solo a ese agente.
Ctrl+C detiene el equipo en la ventana principal. En equipo --chat solo cierra el chat.
Duración máxima predeterminada de 1 hora. Ajusta con EQUIPO_HORAS=2 equipo "tarea".
Usa carpetas de confianza. Se podrán editar archivos y ejecutar comandos.
En una carpeta sin Git, multiagents inicia un repositorio local.`)
  process.exit(task ? 0 : 1)
}
const env: Record<string, string> = {
  ...(process.env as Record<string, string>),
  EQUIPO_CLI: '1',
  MULTIAGENTS_NO_DASHBOARD: '1',
}
const plan = perfil(modo, task)
const claudeCLI = 'claude'
env.MULTIAGENTS_CLAUDE_COMMAND = claudeCLI
let missingClaude = ''
if (!preview && !['--ultimo', '--estado', '--panel'].includes(task)) {
  for (const cli of ['codex', 'agy', ...(viaAgy ? [] : ['claude'])]) {
    if (!Bun.which(cli)) fail('Falta ' + cli + '. Repite la instalación.')
  }
  let loggedIn = false
  if (!viaAgy) {
    const check = Bun.spawnSync([claudeCLI, 'auth', 'status', '--json'], { timeout: 10000 })
    try {
      loggedIn = check.exitCode === 0 && JSON.parse(check.stdout.toString()).loggedIn === true
    } catch {}
  }
  if (!loggedIn) {
    const list = forceCode ? null : Bun.spawnSync(['agy', 'models'], { timeout: 15000 })
    const available =
      list?.exitCode === 0 &&
      list.stdout
        .toString()
        .split(/\r?\n/)
        .some((line) => line.trim().split(/\s+/)[0] === plan.claude)
    if (available) viaAgy = true
    else if (viaAgy)
      missingClaude =
        'Antigravity no ofrece Opus 5.6 High en el catálogo actual. Usa Claude Code con claude auth login y ejecuta equipo sin --claude-agy.'
    else
      missingClaude =
        'Falta iniciar sesión en Claude Code para usar Opus 5.6 en alto. Ejecuta claude auth login y vuelve a abrir equipo.'
  }
}
env.EQUIPO_CODEX = process.env.EQUIPO_CODEX || plan.codex
env.EQUIPO_ESFUERZO = process.env.EQUIPO_ESFUERZO || plan.esfuerzo
env.EQUIPO_CLAUDE_AGY = plan.claude
env.MULTIAGENTS_CLAUDE_MODEL = plan.nativo
env.EQUIPO_CLAUDE_EFFORT = plan.esfuerzoClaude
env.MULTIAGENTS_ANTIGRAVITY_MODEL = process.env.MULTIAGENTS_ANTIGRAVITY_MODEL || plan.gemini
const resumen = [
  'Modo ' + modo + (modo === 'auto' ? ' · selección según el texto de la tarea' : ''),
  '  Codex         ' + env.EQUIPO_CODEX + ' · ' + env.EQUIPO_ESFUERZO,
  '  Claude        ' +
    (viaAgy
      ? env.EQUIPO_CLAUDE_AGY + ' (vía Antigravity)'
      : env.MULTIAGENTS_CLAUDE_MODEL + ' · ' + env.EQUIPO_CLAUDE_EFFORT + ' (Claude Code)'),
  '  Antigravity   ' + env.MULTIAGENTS_ANTIGRAVITY_MODEL,
].join('\n')
if (preview) {
  console.log(process.stdout.isTTY ? summary(resumen) : resumen)
  if (missingClaude) console.warn(missingClaude)
  process.exit(0)
}
if (missingClaude) {
  console.error(missingClaude)
  console.error('No se han iniciado agentes. No se usará Claude 5.5.')
  process.exit(1)
}
if (!env.DEVELOPER_DIR && fs.existsSync('/Library/Developer/CommandLineTools/usr/bin/git'))
  env.DEVELOPER_DIR = '/Library/Developer/CommandLineTools'
fs.mkdirSync(base, { recursive: true, mode: 0o700 })
const key = new Bun.CryptoHasher('sha256').update(cwd).digest('hex').slice(0, 20)
const last = path.join(base, cwd === home ? 'reciente' : key)
if (task === '--ultimo') {
  if (!fs.existsSync(last)) {
    console.error('Aún no hay sesiones en esta carpeta.')
    process.exit(1)
  }
  const raw = fs.readFileSync(path.join(base, fs.readFileSync(last, 'utf8') + '.txt'), 'utf8')
  console.log(process.stdout.isTTY ? lastReport(raw, detail) : safe(raw))
  process.exit(0)
}
if (['--estado', '--panel'].includes(task)) {
  const cmd =
    task === '--estado'
      ? ['status']
      : ['dashboard', ...(fs.existsSync(last) ? [fs.readFileSync(last, 'utf8')] : [])]
  process.exit(
    await Bun.spawn([process.execPath, import.meta.dir + '/cli.ts', ...cmd], {
      env,
      stdio: ['inherit', 'inherit', 'inherit'],
    }).exited,
  )
}
if ([os.homedir(), '/'].includes(cwd)) {
  console.error('Entra en la carpeta del proyecto con cd antes de ejecutar equipo.')
  process.exit(1)
}
if (secret(task)) fail('La tarea parece contener una contraseña o una clave. Retírala antes de enviar.')
const configFile = path.join(cwd, '.agents', 'mcp_config.json')
const previousConfig = fs.existsSync(configFile) ? fs.readFileSync(configFile) : null
const hadAgentDir = fs.existsSync(path.dirname(configFile))
let generated: Buffer | undefined
const broker = new BrokerClient(brokerUrl())
const id = 'equipo-' + Date.now() + '-' + crypto.randomUUID().slice(0, 5)
const report = path.join(base, id + '.txt')
const log = path.join(base, id + '.log')
let ui: ReturnType<typeof chat> | undefined
const feed = terminalFeed()
const out = (s: string, formatted?: string) => {
  s = safe(s)
  fs.appendFileSync(report, s + '\n', { mode: 0o600 })
  const view = process.stdout.isTTY ? (formatted ?? feed.message(s)) : s
  if (!view) return
  if (ui) ui.print(view)
  else console.log(view)
}
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [import.meta.dir + '/orchestrator/orchestrator-server.ts'],
  env,
  cwd,
  stderr: 'pipe',
})
transport.stderr!.on('data', (data) => fs.appendFileSync(log, data, { mode: 0o600 }))
const client = new Client({ name: 'equipo', version: '1.0.0' })
const call = async (name: string, params: any) => {
  const r = await client.callTool({ name, arguments: params }, undefined, { timeout: 150000 })
  const s = (r.content as { text?: string }[]).map((x) => x.text).join('\n')
  if (r.isError) throw Error(s)
  return s
}
const shared = `Trabajad en paralelo sobre un único encargo. Respetad cualquier reparto explícito del usuario. Identificaos con los nombres Codex, Claude y Antigravity. Usad send_message para acordar quién se ocupa de cada parte, acquire_file antes de editar y release_file al terminar. Si se pide solo análisis, no editéis. Limitad el trabajo al proyecto. No publiquéis, enviéis mensajes externos ni hagáis commits. Al terminar, usad signal_done con resultados concretos en español, pruebas y límites. Si vuestra CLI no permite ejecutar comandos, delegad los comandos de prueba en Codex y entregad vuestro trabajo con signal_done. No respondáis a los avisos automáticos de finalización. Evitad mensajes repetitivos. Si recibís un mensaje [Usuario en directo], aplicadlo a la tarea y responded al usuario con send_message dirigido a "orchestrator".`
const agents = [
  [
    'codex',
    'Codex',
    'Team Lead',
    'Coordina y participa. Divide el encargo según su contenido en tres aportaciones complementarias. Envía enseguida una a Claude y otra a Antigravity por send_message. Ejecuta tu parte en paralelo. Revisa las entregas, usa approve o submit_feedback y da el resumen conjunto con signal_done cuando estén integradas.',
  ],
  [
    viaAgy ? 'antigravity' : 'claude',
    'Claude',
    'Collaborator',
    'Si tu plataforma es Antigravity, usa sus herramientas nativas de edición y lectura y deja los comandos de terminal a Codex. Empieza ya analizando la lógica y los requisitos. Acuerda con Codex una parte independiente según el encargo, realízala y comunica resultados y comprobaciones.',
  ],
  [
    'antigravity',
    'Antigravity',
    'Contributor',
    'Usa las herramientas nativas de edición y lectura de Antigravity y deja los comandos de terminal a Codex. Empieza ya explorando cómo validar el resultado y los casos límite. Acuerda con Codex otra parte independiente, como interfaz, pruebas o verificación según el encargo. Realízala y comunica resultados.',
  ],
].map(([agent_type, name, role, role_description]) => ({
  agent_type,
  name,
  role,
  role_description,
  initial_task: shared + '\n\nEncargo del usuario:\n' + task,
}))
let started = false,
  stop = false,
  connected = false
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'])
  process.on(sig, () => {
    stop = true
  })
const seen = new Set(),
  states = new Map()
const clean = (s: string) => s.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '').trim()
try {
  if (await broker.isAlive()) {
    const live = new Set(
      (await broker.listPeers({ scope: 'machine', cwd, git_root: null })).map((p) => p.session_id),
    )
    const active = (await broker.listSessions()).find(
      (s) => s.project_dir === cwd && ['active', 'paused'].includes(s.status) && live.has(s.id),
    )
    if (active)
      throw Error('Ya hay un equipo en este proyecto. Para escribirle usa equipo --chat ' + active.id)
  }
  rememberFolder(cwd)
  out(
    'Proyecto ' + cwd + '\nSesión ' + id + '\nIniciando Codex, Claude y Antigravity…',
    '  Iniciando equipo…',
  )
  out(resumen, summary(resumen))
  await client.connect(transport)
  connected = true
  started = true
  const created = await call('create_team', { project_dir: cwd, session_name: id, agents })
  if (!created.includes('created with 3 agents')) throw Error(created)
  if (fs.existsSync(configFile)) generated = fs.readFileSync(configFile)
  fs.writeFileSync(last, id, { mode: 0o600 })
  fs.writeFileSync(path.join(base, 'reciente'), id, { mode: 0o600 })
  out('Panel en otra terminal: equipo --panel', '')
  if (process.stdin.isTTY && process.stdout.isTTY && !stop)
    ui = chat(
      broker,
      id,
      false,
      () => {
        stop = true
      },
      feed,
    )
  const start = Date.now()
  const names = new Map()
  const badSince = new Map()
  while (!stop) {
    const slots = await broker.listSlots(id)
    for (const s of slots) names.set(s.id, s.display_name)
    const msgs = await broker.getMessageLog(id, { limit: 100 })
    for (const m of msgs.sort((a, b) => a.id - b.id)) {
      if (seen.has(m.id)) continue
      seen.add(m.id)
      if (!m.from_slot_id || !m.text) continue
      const direct = m.to_id === 'orchestrator' || m.to_id === '__orchestrator__'
      const done = ['review_request', 'task_complete'].includes(m.msg_type)
      const line =
        '[' +
        (names.get(m.from_slot_id) || m.from_slot_id) +
        (direct ? ' → Tú' : done ? ' · resultado' : ' → ' + (names.get(m.to_slot_id) || 'equipo')) +
        '] ' +
        clean(m.text).replace(/^.+? \([^)]+\) has completed their work: /, '')
      if (!direct && seen.has(line)) continue
      seen.add(line)
      out(line)
    }
    for (const s of slots) {
      const snapshot = JSON.parse(s.context_snapshot || '{}')
      const summary = String(snapshot.last_summary || '')
      if (
        /^(Failed to authenticate|Not logged in|Please run \/login|OAuth session expired|Invalid API key|You.ve hit your limit|API Error: (401|403|429))/i.test(
          summary,
        )
      ) {
        throw Error(
          s.display_name +
            ' · ' +
            summary.slice(0, 200) +
            (s.agent_type === 'claude' ? ' · Comprueba el acceso a Opus 5.6 con claude auth login.' : ''),
        )
      }
      const labels: Record<string, string> = {
        connected: 'conectado',
        disconnected: 'desconectado',
        idle: 'en espera',
        working: 'trabajando',
        approved: 'aprobado',
        addressing_feedback: 'corrigiendo',
        done_pending_review: 'en revisión',
        released: 'finalizado',
      }
      const state = (labels[s.status] || s.status) + ' / ' + (labels[s.task_state] || s.task_state)
      if (states.get(s.id) !== state) {
        out(s.display_name + ' · ' + state, statusText(s.display_name || s.agent_type, state))
        states.set(s.id, state)
      }
      if (s.status === 'disconnected' || !s.peer_id) {
        if (!badSince.has(s.id)) badSince.set(s.id, Date.now())
        if (Date.now() - badSince.get(s.id) > 120000) throw Error(s.display_name + ' sin conexión MCP.')
      } else badSince.delete(s.id)
    }
    if (
      !ui?.busy &&
      slots.length === 3 &&
      slots.every((s) => ['approved', 'released'].includes(s.task_state))
    ) {
      const pendingUser = msgs.some(
        (m) =>
          m.from_id === 'orchestrator' &&
          m.text?.startsWith('[Usuario en directo]') &&
          (!m.acked_at || Date.now() - Date.parse(m.acked_at) < 4500) &&
          Date.now() - Date.parse(m.sent_at) < 90000,
      )
      if (pendingUser) {
        await Bun.sleep(800)
        continue
      }
      out('Equipo finalizado. Consulta el registro con equipo --ultimo.', finalText())
      break
    }
    if (Date.now() - start > 3600000 * Number(env.EQUIPO_HORAS || 1))
      throw Error('Se alcanzó el límite de tiempo. Puedes ajustarlo con EQUIPO_HORAS.')
    await Bun.sleep(2000)
  }
  if (stop) {
    out('Sesión interrumpida.')
    process.exitCode = 130
  }
} catch (e) {
  console.error(clean(String(e)) + '\nDiagnóstico: ' + log)
  process.exitCode = 1
} finally {
  ui?.close()
  await ui?.drain()
  if (started && (await broker.isAlive())) {
    try {
      if ((await broker.listSessions()).some((s) => s.id === id))
        await call('end_session', { session_id: id, create_pr: false })
    } catch (e) {
      console.error('Error al cerrar:', String(e))
    }
  }
  if (connected) await client.close()
  if (generated && fs.existsSync(configFile) && generated.equals(fs.readFileSync(configFile))) {
    if (previousConfig !== null) fs.writeFileSync(configFile, previousConfig)
    else fs.unlinkSync(configFile)
    if (!hadAgentDir)
      try {
        fs.rmdirSync(path.dirname(configFile))
      } catch {}
  }
}
