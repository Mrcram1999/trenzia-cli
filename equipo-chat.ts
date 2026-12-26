import * as readline from 'node:readline'
import { BrokerClient } from './shared/broker-client.ts'
import { brokerUrl } from './shared/broker-url.ts'
import type { Slot } from './shared/types.ts'

import { terminalFeed, promptText, safe, statusText } from './equipo-vista.ts'
const clean = (s: string) => s.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g, '').trim()
export const secret = (s: string) =>
  /(?:\b(?:pass(?:word|wd)?|contrase[nñ]a|api[_ -]?key|token|clave privada)\s*(?::|=|es\s)\s*\S+|-----BEGIN [\w ]*PRIVATE KEY-----|\b(?:sk-[a-zA-Z0-9_-]{20,}|ghp_\w{20,}))/i.test(
    s,
  )
const help =
  '  Escribe a todos o empieza por @codex, @claude o @antigravity. Evita las contraseñas.\n  /estado   /leer 3   /actividad   /todo   /resumen   /ayuda   /salir'
const aliases: Record<string, string> = {
  chatgpt: 'codex',
  gemini: 'antigravity',
  todos: 'todos',
  claude: 'claude',
  codex: 'codex',
  antigravity: 'antigravity',
}
const stateText: Record<string, string> = {
  connected: 'conectado',
  disconnected: 'desconectado',
  idle: 'en espera',
  working: 'trabajando',
  approved: 'aprobado',
  addressing_feedback: 'corrigiendo',
  done_pending_review: 'en revisión',
  released: 'finalizado',
}
const name = (s: Slot) => s.display_name || s.agent_type
export async function sendLine(b: BrokerClient, id: string, line: string): Promise<string> {
  const msg = clean(line)
  if (secret(msg)) return 'No enviado. Parece que hay una contraseña o clave. Retírala del mensaje.'
  const tag = msg.match(/^@([^\s:,]+)[:,]?\s*(.*)$/s)
  const dest = tag ? aliases[tag[1]!.toLowerCase()] : 'todos'
  if (!dest) return 'Destinatario desconocido. Usa @codex, @claude, @antigravity o @todos.'
  const body = (tag ? tag[2] : msg)?.trim()
  if (!body) return 'Escribe un mensaje después del nombre.'
  const session = await b.getSession(id)
  if (!session || session.status !== 'active') return 'No enviado. La sesión ya no está activa.'
  const slots = (await b.listSlots(id)).filter(
    (s) => s.task_state !== 'released' && (dest === 'todos' || name(s).toLowerCase() === dest),
  )
  if (!slots.length) return 'No hay destinatarios disponibles.'
  const sent: string[] = [],
    skipped: string[] = []
  for (const s of slots) {
    if (s.status !== 'connected' && !s.peer_id) {
      skipped.push(name(s))
      continue
    }
    try {
      const result = await b.sendMessage({
        from_id: 'orchestrator',
        to_slot_id: s.id,
        session_id: id,
        msg_type: 'chat',
        text:
          '[Usuario en directo] ' +
          body +
          '\nResponde brevemente al usuario mediante send_message con to_id="orchestrator". Ten en cuenta esta indicación en el trabajo actual. Si implica cambios, termina con signal_done cuando estén listos.',
      })
      if (result.ok) sent.push(name(s))
      else skipped.push(name(s))
    } catch {
      skipped.push(name(s))
    }
  }
  return [
    sent.length ? 'En cola para ' + sent.join(', ') + '.' : '',
    skipped.length ? 'Sin enviar a ' + skipped.join(', ') + '.' : '',
  ]
    .filter(Boolean)
    .join(' ')
}

export function chat(
  b: BrokerClient,
  id: string,
  attached: boolean,
  onStop: () => void,
  feed = terminalFeed(),
) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: true,
    prompt: promptText,
    historySize: 0,
  })
  let closed = false
  let pending = 0
  let chain = Promise.resolve()
  const print = (s: string) => {
    if (closed) {
      console.log(s)
      return
    }
    const { rows } = rl.getCursorPos()
    readline.cursorTo(process.stdout, 0)
    if (rows) readline.moveCursor(process.stdout, 0, -rows)
    readline.clearScreenDown(process.stdout)
    console.log(s)
    // The cursor is already at the top of the old input, including wrapped lines.
    Object.assign(rl, { prevRows: 0 })
    rl.prompt(true)
    if (process.env.TERM === 'dumb' && rl.line) process.stdout.write(rl.line)
  }
  const close = () => {
    if (!closed) rl.close()
  }
  rl.on('close', () => {
    closed = true
    process.stdin.pause()
    if (attached) onStop()
  })
  rl.on('SIGINT', () => {
    close()
    onStop()
  })
  rl.on('line', (line) => {
    const v = line.trim()
    rl.prompt()
    if (!v) return
    if (v === '/salir') {
      close()
      if (!attached)
        console.log('Chat cerrado. El equipo continúa. Para volver, usa equipo --chat en otra pestaña.')
      return
    }
    const view = feed.command(v)
    if (view !== null) {
      print(view)
      return
    }
    if (v === '/ayuda') {
      print(help)
      return
    }
    if (/^\/[a-z]+$/i.test(v) && v !== '/estado') {
      print('Comando desconocido. Usa /ayuda.')
      return
    }
    pending++
    chain = chain
      .then(async () => {
        if (v === '/estado') {
          print(
            (await b.listSlots(id))
              .map((s) =>
                statusText(
                  name(s),
                  (stateText[s.status] || s.status) + ' / ' + (stateText[s.task_state] || s.task_state),
                ),
              )
              .join('\n'),
          )
          return
        }
        print(await sendLine(b, id, v))
      })
      .catch(() => print('No se pudo contactar con la sesión.'))
      .finally(() => {
        pending--
      })
  })
  console.log('  Escribe a todos o usa @nombre   ·   /ayuda')
  rl.prompt()
  return {
    print,
    close,
    get busy() {
      return pending > 0 || (!closed && !!rl.line.trim())
    },
    drain: () => chain,
  }
}

export async function attach(requested?: string) {
  if (!process.stdin.isTTY) throw Error('Abre equipo --chat en Terminal.')
  const b = new BrokerClient(brokerUrl())
  if (!(await b.isAlive())) throw Error('No hay equipo en marcha. Inicia uno con equipo --auto.')
  const live = new Set(
    (await b.listPeers({ scope: 'machine', cwd: process.cwd(), git_root: null })).map((p) => p.session_id),
  )
  const options = (await b.listSessions()).filter(
    (s) => s.status === 'active' && live.has(s.id) && (!requested || requested === s.id),
  )
  if (!options.length) throw Error('No hay una sesión conectada. Usa equipo --estado.')
  if (options.length > 1)
    throw Error(
      'Elige el proyecto con el comando correspondiente.\n' +
        options.map((s) => s.project_dir + '    equipo --chat ' + s.id).join('\n'),
    )
  const session = options[0]!
  const id = session.id
  let last = Math.max(0, ...(await b.getMessageLog(id, { limit: 10 })).map((m) => m.id))
  let stopped = false
  console.log(
    'Chat · ' +
      clean(session.project_dir) +
      '\nSesión ' +
      id +
      ' · Ctrl+C sale del chat y mantiene el equipo en marcha.',
  )
  const feed = terminalFeed()
  const ui = chat(
    b,
    id,
    true,
    () => {
      stopped = true
    },
    feed,
  )
  let failures = 0
  const shown = new Set<string>()
  try {
    while (!stopped) {
      try {
        const slots = await b.listSlots(id)
        const names = new Map(slots.map((s) => [s.id, name(s)]))
        const msgs = await b.getMessageLog(id, { limit: 150 })
        for (const m of msgs.sort((a, b) => a.id - b.id)) {
          if (m.id <= last) continue
          last = m.id
          if (!m.from_slot_id) continue
          const direct = ['orchestrator', '__orchestrator__'].includes(m.to_id)
          const done = ['review_request', 'task_complete'].includes(m.msg_type)
          const target = names.get(m.to_slot_id) || 'equipo'
          const line =
            '[' + (names.get(m.from_slot_id) || m.from_slot_id) +
            (direct ? ' → Tú' : done ? ' · resultado' : ' → ' + target) +
            '] ' + safe(m.text)
          if (direct || !shown.has(line)) {
            shown.add(line)
            ui.print(feed.message(line))
          }
        }
        if ((await b.getSession(id)).status !== 'active' || slots.every((s) => s.status === 'disconnected'))
          break
        failures = 0
      } catch {
        if (++failures >= 3) break
      }
      await Bun.sleep(1000)
    }
  } finally {
    await ui.drain()
    ui.close()
    console.log(stopped ? 'Chat desconectado.' : 'La sesión ha terminado o se ha desconectado.')
  }
}
