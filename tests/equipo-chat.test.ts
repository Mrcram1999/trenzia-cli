import { test, expect } from 'bun:test'
import { sendLine } from '../equipo-chat'
import type { BrokerClient } from '../shared/broker-client'
import type { SendMessageRequest } from '../shared/types'
function fake(status = 'active') {
  const sent: SendMessageRequest[] = []
  const b = {
    getSession: async () => ({ status }),
    listSlots: async () =>
      ['Codex', 'Claude', 'Antigravity'].map((display_name, i) => ({
        display_name,
        id: i + 1,
        status: 'connected',
        task_state: 'working',
      })),
    sendMessage: async (m: SendMessageRequest) => {
      sent.push(m)
      return { ok: true }
    },
  } as unknown as BrokerClient
  return { sent, b }
}
test('envía a los tres en la sesión solicitada', async () => {
  const { sent, b } = fake()
  await sendLine(b, 'a', 'Cambia el título')
  expect(sent.map((m) => m.to_slot_id)).toEqual([1, 2, 3])
  expect(
    sent.every(
      (m) => m.session_id === 'a' && m.from_id === 'orchestrator' && m.text.includes('Cambia el título'),
    ),
  ).toBe(true)
})
test('envío individual por nombre o alias', async () => {
  const { sent, b } = fake()
  for (const alias of ['codex', 'Claude', 'antigravity', 'chatgpt', 'gemini'])
    await sendLine(b, 'b', '@' + alias + ': ¿Cómo va?')
  expect(sent.map((m) => m.to_slot_id)).toEqual([1, 2, 3, 1, 3])
})
test('no reenvía mensajes con contraseñas reconocibles o destinatario dudoso', async () => {
  const { sent, b } = fake()
  for (const msg of [
    '@otra prueba',
    '@codex',
    '@claude contraseña: dato-ficticio',
    'pass=ejemplo',
    'api_key: simulacion',
    '',
  ])
    await sendLine(b, 'b', msg)
  expect(sent).toHaveLength(0)
})
test('ignora sesiones archivadas', async () => {
  const { sent, b } = fake('archived')
  await sendLine(b, 'b', 'Hola')
  expect(sent).toHaveLength(0)
})
