export type Modo = 'auto' | 'rapido' | 'max' | 'normal'
type Nivel = Exclude<Modo, 'auto'>

export function perfil(modo: Modo, tarea: string) {
  const t = tarea
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  let codex: Nivel = 'normal',
    gemini: Nivel = 'normal'
  if (modo !== 'auto') codex = gemini = modo
  else {
    const amplio =
      /\b(desde cero|complet[ao]s?|integral|produccion|production|end.to.end|full.stack|auditoria|a fondo|complej[ao]|critico|maxima potencia|exhaustiv[ao])\b/.test(
        t,
      )
    const sistemas =
      /\b(arquitectura|architecture|migraci\w*|migrar|refactor\w*|concurrencia|escalabilidad|infraestructura|multiplataforma|monorepo|rendimiento|performance|seguridad|autenticacion|pagos|base de datos)\b/.test(
        t,
      )
    const logica =
      /\b(algoritm\w*|razonamiento|logica compleja|condicion de carrera|deadlock|intermitente|depura\w*|debug\w*|optimiz\w*|backend)\b/.test(
        t,
      )
    const visual =
      /\b(diseno|redisen\w*|interfaz|ui|ux|accesibilidad|responsive|animacion\w*|video|3d|frontend|visual|maquet\w*|captura\w*|imagenes)\b/.test(
        t,
      )
    const breve =
      t.length < 190 &&
      /\b(typo|errata\w*|ortografia|renombra\w*|traduce|comentario\w*|formatea|color|titulo|texto|sencill[oa]|simple|rapido|calcula|prueba de conexion)\b/.test(
        t,
      )
    if (amplio || t.length > 1500) codex = gemini = 'max'
    else if (breve && !sistemas && !visual && !logica) codex = gemini = 'rapido'
    else {
      if (sistemas) codex = 'max'
      if (visual) gemini = 'max'
    }
  }
  return {
    niveles: { codex, claude: 'max', gemini },
    codex: codex === 'rapido' ? 'gpt-6.2-sol' : 'gpt-6.3-astra',
    esfuerzo: { rapido: 'low', normal: 'high', max: 'ultra' }[codex],
    claude: 'claude-opus-5-6-high',
    nativo: 'claude-opus-5-6',
    esfuerzoClaude: 'high',
    gemini: { rapido: 'gemini-4-neon-low', normal: 'gemini-4-neon-medium', max: 'gemini-4-neon-xhigh' }[
      gemini
    ],
  }
}
