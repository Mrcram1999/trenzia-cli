# TrenzIA

Tres hilos de trabajo, una sola terminal.

**Una tarea para Codex, Claude y Antigravity desde la misma terminal.** Escribe en español, sigue sus mensajes y cambia las instrucciones mientras trabajan. Funciona en macOS y está preparado para Windows con Ubuntu en WSL 2.

```text
equipo --auto
```

Por ejemplo, pide «Cread una lista de tareas en HTML, CSS y JavaScript. Claude se ocupa de guardar las tareas, Antigravity de la interfaz y Codex de integrar y probar». Mientras trabajan, escribe `/todo` para ver cómo se coordinan o `@claude conserva las tareas al cerrar el navegador`.

TrenzIA adapta [multiagents de zetbrush](https://github.com/zetbrush/multiagents). Añade el arranque de los tres agentes, perfiles de modelos, una vista compacta en color, chat en directo y memoria de la última carpeta. Es un proyecto independiente.

## 1. Prepara la terminal

**macOS** · Abre Terminal y comprueba `git --version`. Si te pide instalar las herramientas de Apple, acepta, espera a que termine y vuelve a abrir Terminal. También puedes iniciar la instalación con `xcode-select --install`.

**Windows** · Abre PowerShell como administrador y ejecuta lo siguiente una sola vez si aún no tienes [Ubuntu en WSL 2](https://learn.microsoft.com/es-es/windows/wsl/install).

```powershell
wsl --install -d Ubuntu
```

Reinicia si Windows lo pide. Abre **Ubuntu**, crea tu usuario de Linux y ejecuta ahí estos comandos. Continúa en Ubuntu durante toda la instalación y el uso de TrenzIA.

```bash
sudo apt update && sudo apt install -y git curl unzip ca-certificates
```

## 2. Instala TrenzIA

En Terminal de macOS o en Ubuntu de Windows, con tu usuario habitual, ejecuta lo siguiente.

```bash
cd ~
git clone https://github.com/Mrcram1999/trenzia-cli.git && bash trenzia-cli/install.sh
```

Puedes revisar [install.sh](install.sh) antes de ejecutarlo. Descarga una [versión fija de multiagents](https://github.com/zetbrush/multiagents/tree/b0ed6961e445e7bfc570456737954344ec52e20e), verifica el archivo, aplica el parche de TrenzIA y ejecuta las pruebas. Si hacen falta, instala [Bun](https://bun.sh/docs/installation), [Codex](https://developers.openai.com/codex/cli), [Claude Code](https://code.claude.com/docs/en/setup) y [Antigravity CLI](https://antigravity.google/docs/cli/getting-started) desde sus instaladores oficiales. Añade las rutas de los comandos al perfil de Bash o Zsh. No uses sudo para instalar TrenzIA.

**Abre otra terminal** y conecta tus propias cuentas. Cada proveedor te guiará en el inicio de sesión. En WSL usa las cuentas dentro de Ubuntu.

```bash
equipo --conectar
equipo --doctor
```

`--doctor` comprueba las sesiones, sin validar los permisos para cada modelo. El acceso a los modelos, los límites y los costes dependen de cada cuenta. El repositorio no incluye créditos ni suscripciones.

## 3. Haz una primera prueba

Empieza en una carpeta vacía. La primera orden solo muestra los modelos. La segunda inicia el equipo y te pide confirmar la carpeta y escribir la tarea.

```bash
mkdir -p ~/prueba-equipo && cd ~/prueba-equipo
equipo --auto --ver "Crea una lista de tareas con una interfaz accesible"
equipo --auto
```

> Cread una lista de tareas que funcione sin internet. Guardad los datos en el navegador. Repartíos la interfaz, el almacenamiento y las pruebas. Entregad un único index.html y explicadme cómo comprobarlo.

Si inicias `equipo` desde tu carpeta personal, pulsa Intro para reutilizar el último proyecto. Si ya estás en una carpeta de trabajo, se propone esa. También puedes escribir la tarea directamente desde el proyecto.

```bash
equipo --max "Revisad la arquitectura, los casos límite y las pruebas. Solo análisis, sin editar."
```

## Qué modo elegir

Los tres agentes participan en todos los modos. Codex coordina y revisa, Claude aporta lógica y requisitos, y Antigravity aporta interfaz, pruebas o verificación. Puedes cambiar el reparto en el encargo.

| Comando | Cuándo usarlo | Codex | Claude Code | Antigravity |
| --- | --- | --- | --- | --- |
| `equipo` | Trabajo habitual | GPT-6.3 Astra · high | Opus 5.6 · high | Gemini 4 Neon · medium |
| `equipo --auto` | Elegir según el encargo | Según tarea | Opus 5.6 · high | Según tarea |
| `equipo --max` | Auditorías y cambios complejos | GPT-6.3 Astra · ultra | Opus 5.6 · high | Gemini 4 Neon · xhigh |
| `equipo --rapido` | Textos y cambios pequeños | GPT-6.2 Sol · low | Opus 5.6 · high | Gemini 4 Neon · low |

`--auto` usa palabras clave y longitud al arrancar. Por ejemplo, «arquitectura» aumenta el esfuerzo de Codex, «interfaz» el de Gemini y «auditoría» el de ambos. El modo rápido puede seguir consumiendo bastante cuota porque mantiene a Claude en alto. Con `--ver` puedes consultar cualquier perfil sin iniciar una tarea.

## Habla con el equipo en directo

| Escribe durante la sesión | Resultado |
| --- | --- |
| `/todo` | Muestra los siguientes mensajes entre agentes. |
| `/resumen` | Vuelve a la vista breve de respuestas y resultados. |
| `/actividad` | Recupera los últimos ocho mensajes de esta vista. |
| `/leer 3` | Abre el mensaje número 3 completo. |
| `/estado` | Consulta el estado de cada agente. |
| `@claude revisa el guardado` | Envía una indicación a Claude. También funcionan `@codex` y `@antigravity`. |
| `Que funcione también en móvil` | Envía la indicación a todos los agentes disponibles. |
| `/ayuda` | Muestra los controles de chat. |

Los mensajes son intercambios explícitos entre agentes. Pueden tardar en procesar las indicaciones. Espera a ver el indicador **Tú ›** para escribir. Si aparece el prompt de tu sistema, vuelve a entrar con `equipo --chat` si la tarea sigue activa.

| En otra terminal o al finalizar | Resultado |
| --- | --- |
| `equipo --chat` | Conecta otra pestaña a la sesión en marcha. Usa `/todo` para seguir los intercambios nuevos. |
| `equipo --estado` | Consulta el estado del servicio. |
| `equipo --panel` | Abre el panel de multiagents. |
| `equipo --ultimo` | Consulta las entregas del último encargo en esta carpeta. |
| `equipo --ultimo --todo` | Incluye los mensajes de coordinación guardados. |
| `equipo --help` | Lista las opciones de arranque. |

**Ctrl+C** detiene el equipo desde la ventana principal. En la pestaña de `--chat` solo desconecta esa vista. El límite por defecto es de una hora. Puedes cambiarlo con `EQUIPO_HORAS=2 equipo --auto`.

## Acceso, permisos y datos

- Usa una carpeta de confianza, preferiblemente una copia con control de versiones. Los agentes pueden leer y editar archivos, ejecutar comandos y enviar contexto a sus proveedores. Revisa los cambios con `git diff` y comprueba también los archivos nuevos.
- Evita claves, credenciales, datos personales y copias de producción. Hay filtros básicos para algunos secretos y no cubren todos los formatos. Los comandos con texto también pueden quedar en el historial del shell.
- Los registros y la última carpeta se guardan en `~/.local/share/equipo-cli/sesiones`. El motor usa `~/.multiagents` y puede crear `.multiagents/`, iniciar Git y configurar temporalmente `.agents/mcp_config.json` dentro del proyecto. Revisa esos archivos antes de compartir el proyecto, especialmente tras un cierre forzado.
- La coordinación usa un servicio local de multiagents. Ejecútalo en un equipo de confianza. Las instrucciones de coordinación piden reservar archivos y evitar publicaciones y commits. Revisa siempre el trabajo antes de usarlo.

## Si algo falla

- Si el comando no aparece, prueba `~/.local/bin/equipo --doctor`. En shells distintos de Bash o Zsh, añade `~/.local/bin` y `~/.bun/bin` al PATH.
- Para reconectar una sola cuenta usa `codex login`, `claude auth login` o `agy login`. Si en WSL no se abre el navegador de Google, prueba `agy login --no-browser`.
- Actualiza las CLI si faltan opciones de ejecución. Comprueba los modelos disponibles en tu plan. Puedes ajustar Codex con `EQUIPO_CODEX` y `EQUIPO_ESFUERZO`, y Gemini con `MULTIAGENTS_ANTIGRAVITY_MODEL`. Consulta `agy models` para conocer el catálogo de tu cuenta.
- Claude solicita Opus 5.6 en alto. `--claude-code` requiere la cuenta de Claude Code. `--claude-agy` solo funciona si Antigravity ofrece `claude-opus-5-6-high`. Sin sesión de Claude Code se busca ese modelo en Antigravity. No hay sustitución automática por una versión inferior.
- Para actualizar, cierra las sesiones y ejecuta `cd ~/trenzia-cli && git pull --ff-only && bash install.sh`. Si ya existe un comando distinto en `~/.local/bin/equipo`, el instalador se detiene y lo conserva.

Si ya lo instalaste como `equipo-cli`, puedes seguir usando el comando `equipo`. Para actualizar esa copia, usa la carpeta donde la clonaste. Se conservan tus sesiones y la última carpeta.

## Desarrollo

El código propio está en los cuatro archivos `equipo*.ts`. El [parche](patches/equipo.patch) adapta los controladores y el lanzador de multiagents. Para repetir las pruebas tras instalar, ejecuta lo siguiente.

```bash
cd ~/.local/share/equipo-cli/engine
bun test ./tests/equipo-*.test.ts
```

Probado en macOS con Apple Silicon. La ruta de Windows usa Ubuntu en WSL 2 y está pendiente de validación en Windows real.

Motor original de [Arman Andreasyan](https://github.com/zetbrush/multiagents). [Licencia MIT](LICENSE).
