import { test, expect } from 'bun:test'
import { buildClaudeArgs } from '../orchestrator/claude-driver'
import { buildAntigravityArgs } from '../orchestrator/antigravity-driver'

test('en equipo, Claude y Antigravity mantienen controles de permisos', () => {
  const prior = process.env.EQUIPO_CLI
  try {
    process.env.EQUIPO_CLI = '1'
    const claude = buildClaudeArgs({ mcpConfig: {} })
    const agy = buildAntigravityArgs({})
    for (const args of [claude, agy]) {
      expect(args).not.toContain('--dangerously-skip-permissions')
    }
    expect(agy).toContain('--sandbox')
    expect(agy).toContain('accept-edits')
    expect(claude).toContain('acceptEdits')
    expect(claude).toContain('--strict-mcp-config')
  } finally {
    if (prior === undefined) delete process.env.EQUIPO_CLI
    else process.env.EQUIPO_CLI = prior
  }
})
