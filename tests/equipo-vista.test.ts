import { test, expect } from 'bun:test'
import { terminalFeed, records, display, safe } from '../equipo-vista'
test('conserva el registro y separa el chat privado del equipo', () => {
  const feed = terminalFeed()
  expect(feed.message('[Claude → Codex] Prueba interna')).toBe('')
  expect(feed.message('[Codex → Tú] ¿Apruebas el cambio?')).toContain('Pregunta para ti')
  expect(feed.command('/leer 1')).toContain('Prueba interna')
  feed.command('/todo')
  expect(feed.message('[Claude → Codex] Detalle')).toContain('Detalle')
  feed.command('/resumen')
  expect(feed.message('[Claude → Codex] Detalle')).toBe('')
})
test('conserva mensajes multilínea sin incluir estados ni duplicar resultados', () => {
  const rec = records(
    'Proyecto /tmp/proyecto\nModo auto\n[Codex → equipo] **Entrega**\nSiguiente línea\nClaude · conectado / trabajando\n[Claude · resultado] Validado\nEquipo finalizado.',
  )
  expect(rec.done).toBe(true)
  expect(rec.messages.length).toBe(2)
  expect(rec.messages[0]?.kind).toBe('direct')
  expect(rec.messages[0]?.body).toBe('**Entrega**\nSiguiente línea')
  expect(display(rec.messages[0]!)).not.toContain('**')
})
test('redacta secretos y retira secuencias de control', () => {
  expect(safe('pass: ejemplo')).not.toContain('ejemplo')
  expect(safe('texto\u001b[0m')).not.toContain('\u001b')
})
