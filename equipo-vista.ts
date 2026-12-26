import path from 'node:path'
export function safe(s: string) {
  return s
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(
      /(\b(?:pass(?:word|wd)?|contrase[nñ]a|api[_ -]?key|token|clave privada)\s*(?::|=|es\s)\s*)\S+/gi,
      '$1[oculto]',
    )
    .replace(/\b(?:sk-[a-zA-Z0-9_-]{20,}|ghp_\w{20,})/g, '[oculto]')
    .replace(/-----BEGIN [\w ]*PRIVATE KEY-----[\s\S]*?(?:-----END [\w ]*PRIVATE KEY-----|$)/g, '[oculto]')
}
export function normalize(text: string) {
  return safe(text)
    .replace(/^(?:Codex|Claude|Antigravity) \([^)]+\) has completed their work: /, '')
    .replace(/^APPROVED by (.+?) \([^)]+\): /, 'Aprobado por $1 · ')
    .replace(/^BLOCKED:\s*/i, 'Pendiente · ')
    .replace(/^(Codex|Claude|Antigravity)(?: → [\w]+)?[.:]\s+/, '')
    .trim()
}
export type Entry = { who: string; target: string; kind: string; body: string; num: number }
export function parseMessage(s: string, num: number): Entry | null {
  const m = s.match(/^\[(Codex|Claude|Antigravity|Tú)(?: → (.+?)| · (resultado))?\]\s*([\s\S]*)$/)
  if (!m) return null
  const [, who, target, result, body] = m
  const kind =
    who === 'Tú'
      ? 'user'
      : result
        ? 'result'
        : !target || ['Tú', 'equipo'].includes(target)
          ? 'direct'
          : 'internal'
  return { who: who!, target: target || '', kind, body: normalize(body!), num }
}
export const isQuestion = (s: string) =>
  /(?:¿[^\n]{2,}|\?|necesit(?:o|amos) que (?:decidas|confirmes|elijas|indiques)|pendiente de tu|confirmaci[oó]n del usuario|(?:me |nos )?puedes confirmar)/i.test(
    s,
  )
export function records(text: string) {
  const parts = text.split(/\n(?=\[(?:Codex|Claude|Antigravity|Tú)(?: → | · resultado\]|\]))/)
  const head = parts.shift() || ''
  const messages: Entry[] = []
  for (const piece of parts) {
    const item = parseMessage(
      piece.split(
        /\n(?=(?:Codex|Claude|Antigravity) · (?:conectado|desconectado|connected|disconnected|starting)|Equipo finalizado\.|Sesión interrumpida\.)/,
      )[0]!,
      messages.length + 1,
    )
    if (item) messages.push(item)
  }
  const folder = head.match(/^Proyecto (.+)$/m)?.[1] || ''
  return {
    folder,
    title: path.basename(folder) || 'Proyecto',
    mode: head.match(/^Modo (\w+)/m)?.[1] || 'normal',
    messages,
    done: /^Equipo finalizado\./m.test(text),
    stopped: /^Sesión interrumpida\./m.test(text),
  }
}
const ansi = !!process.stdout.isTTY && !process.env.NO_COLOR
const color = (n: number, v: string, b = false) =>
  ansi ? '\x1b[' + (b ? '1;' : '') + '38;5;' + n + 'm' + v + '\x1b[0m' : v
const palette: Record<string, number> = { Codex: 80, Claude: 215, Antigravity: 141, Tú: 117 }
const wd = () => Math.min(96, Math.max(28, (process.stdout.columns || 94) - 8))
const dot = (n: number) => color(n, '●')
const paint = (key: string) => color(palette[key] || 117, key, true)
const muted = (s: string) => color(246, s)
function prose(s: string) {
  return s
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`{1,3}/g, '')
    .replace(/^\s*[-*] /gm, '• ')
    .trim()
}
function wrap(s: string) {
  const lines: string[] = []
  for (const para of prose(s).split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/)) {
      if (line && Bun.stringWidth(line + ' ' + word) > wd()) {
        lines.push(line)
        line = ''
      }
      line += (line ? ' ' : '') + word
    }
    if (line || lines.at(-1)) lines.push(line)
  }
  return lines.map((l) => '    ' + l.replace(/https?:\/\/[^\s]+/g, (link) => color(81, link))).join('\n')
}
export const promptText = color(81, 'Tú › ', true)
export function statusText(name: string, state: string) {
  const done = /aprobado|finalizado/.test(state)
  return (
    '  ' +
    (done ? color(78, '✓') : dot(palette[name] || 81)) +
    ' ' +
    paint(name) +
    '  ' +
    color(done ? 78 : 249, state.replace(/^conectado \/ /, ''))
  )
}
export const banner = (mode?: string) =>
  '\n  ' +
  ['Codex', 'Claude', 'Antigravity'].map(paint).join(muted('  ·  ')) +
  (mode ? muted('    /  ' + mode) : '') +
  '\n'
export function summary(s: string) {
  return safe(s)
    .split('\n')
    .map((l) =>
      l
        .replace(
          /^\s*(Codex|Claude|Antigravity)\s+(.+)$/,
          (_, n, v) => '  ' + dot(palette[n] || 81) + ' ' + paint(n) + '  ' + muted(v),
        )
        .replace(/^Modo (\w+).*$/, '  ' + color(117, 'Modo $1', true)),
    )
    .join('\n')
}
export function display(item: Entry, full = false, archived = false) {
  const { who, target, kind, body, num } = item
  const question = isQuestion(body) && kind !== 'internal'
  const title =
    kind === 'result'
      ? who === 'Codex'
        ? 'Resultado del equipo'
        : 'Entrega'
      : kind === 'direct'
        ? question
          ? 'Pregunta para ti'
          : 'Para ti'
        : '→ ' + target
  const head =
    '  ' +
    paint(who) +
    '  ' +
    color(kind === 'result' ? 78 : question ? 221 : 250, title, true) +
    '  ' +
    (archived ? '' : muted('#' + num))
  const lines = wrap(body).split('\n')
  const limit = full ? Infinity : kind === 'internal' ? 2 : kind === 'result' && who === 'Codex' ? 8 : 4
  const extra = lines.length > limit
  const note =
    question && !isQuestion(lines.slice(0, limit).join(' '))
      ? '\n    ' +
        color(221, 'Pregunta', true) +
        '\n' +
        wrap(
          body
            .split(/(?<=[.!])\s+|\n/)
            .find((t) => isQuestion(t))
            ?.slice(0, 320) || '',
        )
      : ''
  const more = extra ? ' …' + note + (archived ? '' : '\n    ' + color(117, '/leer ' + num, true)) : ''
  return '\n' + head + '\n' + lines.slice(0, limit).join('\n') + more
}
export function terminalFeed() {
  let all = false
  const history: Entry[] = []
  const message = (s: string) => {
    const m = parseMessage(s, history.length + 1)
    if (!m) return safe(s)
    history.push(m)
    if (!all && m.kind === 'internal') return ''
    return display(m, all)
  }
  function command(v: string) {
    if (v === '/todo') {
      all = true
      return '  Conversación completa activada. /resumen vuelve a la vista breve.'
    }
    if (v === '/resumen') {
      all = false
      return '  Vista breve · respuestas para ti y resultados.'
    }
    if (v === '/actividad')
      return (
        history
          .slice(-8)
          .map((m) => display(m))
          .join('\n') || 'Aún no hay mensajes.'
      )
    if (/^\/leer(?:\s|$)/.test(v)) {
      const n = Number(v.split(/\s+/)[1] || history.length)
      const m = history[n - 1]
      return m ? display(m, true) : 'Usa /leer seguido del número del mensaje.'
    }
    return null
  }
  return { message, command }
}
export function finalText() {
  return '\n  ' + color(78, '✓ Listo', true) + muted('   equipo --ultimo') + '\n'
}
export function lastReport(s: string, all = false) {
  const rec = records(s)
  const list = all ? rec.messages : rec.messages.filter((m) => m.kind !== 'internal')
  return (
    banner() +
    '  ' +
    safe(rec.folder) +
    '\n' +
    (list.length
      ? (all ? list : list.slice(-5).reverse()).map((m) => display(m, all, true)).join('\n')
      : 'La sesión no tiene entregas para ti todavía.') +
    '\n  ' +
    (all ? '' : muted('equipo --ultimo --todo  ·  Historial completo')) +
    '\n'
  )
}
