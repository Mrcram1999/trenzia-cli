import { test, expect } from 'bun:test'
import { perfil } from '../equipo-modos'
import { buildClaudeArgs } from '../orchestrator/claude-driver'
import { buildAntigravityArgs } from '../orchestrator/antigravity-driver'
test('auto distingue complejidad y tipo de trabajo', () => {
  expect(perfil('auto', 'Corrige una errata')).toEqual(perfil('rapido', ''))
  expect(perfil('auto', 'Desarrolla la aplicación completa')).toEqual(perfil('max', ''))
  expect(perfil('auto', 'Revisa la arquitectura')).toMatchObject({
    niveles: { codex: 'max', claude: 'max', gemini: 'normal' },
  })
  expect(perfil('auto', 'Mejora la interfaz')).toMatchObject({
    niveles: { codex: 'normal', claude: 'max', gemini: 'max' },
  })
  expect(perfil('auto', 'Haz un resumen de los módulos')).toEqual(perfil('normal', ''))
})
for (const mode of ['max', 'normal', 'rapido', 'auto'] as const) {
  test('argumentos de modelos para ' + mode, () => {
    const p = perfil(mode, 'Corrige una errata')
    expect(p.nativo).toBe('claude-opus-5-6')
    expect(p.claude).toBe('claude-opus-5-6-high')
    expect(p.esfuerzoClaude).toBe('high')
    const env = { ...process.env }
    try {
      process.env.EQUIPO_CLI = '1'
      process.env.EQUIPO_CLAUDE_EFFORT = p.esfuerzoClaude
      const args = buildClaudeArgs({ model: p.nativo, mcpConfig: {} })
      expect(args[args.indexOf('--model') + 1]).toBe(p.nativo)
      expect(args[args.indexOf('--effort') + 1]).toBe(p.esfuerzoClaude)
      for (const model of [p.claude, p.gemini]) {
        const ag = buildAntigravityArgs({ model })
        expect(ag[ag.indexOf('--model') + 1]).toBe(model)
      }
    } finally {
      for (const k of ['EQUIPO_CLI', 'EQUIPO_CLAUDE_EFFORT'])
        if (env[k] === undefined) delete process.env[k]
        else process.env[k] = env[k]
    }
  })
}
