# Agentic OS de Prosecnur

Las instrucciones del repo para los agentes de código, sus adaptadores para
Codex y la auditoría que comprueba que lo que dicen sigue siendo cierto.

## Archivos

| Archivo | Contenido | Se edita |
|---|---|---|
| `CLAUDE.md` | Lo que rige en toda sesión: forma de trabajo, comprobaciones, git y redacción | Sí |
| `.claude/rules/` | Las reglas de cada zona del código | Sí |
| `.claude/skills/` | Procedimientos que se cargan cuando hacen falta | Sí |
| `.claude/agents/` | Segundas miradas de solo lectura | Sí |
| `.claude/settings.json` | Variables de entorno y hooks de Claude Code | Sí |
| `AGENTS.md` y `.codex/config.toml` | Entrada y configuración de Codex | Sí |
| `agentic/manifest.json` | Inventario de skills y agentes, límites de crecimiento y contrato semántico | Sí |
| `.agents/skills/` y `.codex/agents/` | Adaptadores para Codex: apuntan a la fuente y no la copian | No, se generan |

Claude carga una regla al abrir un archivo que coincide con sus `paths`. Codex
las lee porque `AGENTS.md` se lo indica. `CLAUDE.md` pesa en todas las sesiones:
lo que solo vale para una zona va en su regla, y lo que solo vale para una tarea,
en una skill.

## Comandos

```bash
node agentic/sync-agentic-os.mjs --write   # genera los adaptadores
node agentic/sync-agentic-os.mjs --check   # comprueba la forma
node agentic/sync-agentic-os.mjs --audit   # comprueba la forma y el contenido
node --test agentic/tests/*.test.mjs
```

`--check` falla si el inventario del manifiesto no coincide con las carpetas, si
una skill o un agente no declara `name` y `description`, o si un adaptador falta,
quedó viejo o se escribió a mano. `--write` no sobrescribe ni borra un archivo
que no lleve su marca.

`--audit` falla además en estos casos:

- un archivo con línea base creció o ya no existe;
- un archivo de `api/R` o `frontend/src` llegó a `policy.frozen_growth_threshold`
  líneas y no tiene línea base ni exención;
- `CLAUDE.md`, `AGENTS.md`, los loops de reparación, una regla, una skill o un
  agente cita una ruta o un `make` que no existe;
- una regla no declara `paths`, o uno de sus patrones no alcanza ningún archivo;
- el contrato semántico no se cumple.

Las pruebas, `--check` y `--audit` corren en `make preflight-rapido` y en el
trabajo `Agentic OS` del CI.

## Archivos que no crecen

`policy.frozen_growth_baseline` guarda cuántas líneas puede tener como máximo
cada archivo grande. Cuando uno llega a su tope, lo nuevo va en un archivo
propio. Subir la línea base es una decisión y se explica en el commit. Si un
archivo se divide, su línea base baja en el mismo cambio, para que no vuelva a
crecer sin aviso. `policy.frozen_growth_exempt` exime a un archivo, con su motivo
en el commit.

## Contrato semántico

`policy.semantic_contract` comprueba que las instrucciones describan el producto
de hoy:

- **Navegación.** `frontend/src/lib/modules.ts` y
  `frontend/src/lib/navegacion/direccion.ts` declaran los mismos cinco niveles:
  módulo, modo, sección, pestaña y panel.
- **API de la interfaz.** Las funciones viven por dominio en
  `frontend/src/api/`, y `frontend/src/api/client.ts` solo las reexporta.
- **Frases vencidas.** `forbidden_fragments` lista textos sobre algo retirado,
  que no pueden volver a `CLAUDE.md`, las reglas, las skills ni los agentes.

## Alta y baja de una skill o un agente

1. Se crea o se borra `.claude/skills/<nombre>/SKILL.md` o
   `.claude/agents/<nombre>.md`. El encabezado lleva `name`, igual al nombre de
   la carpeta o del archivo, y `description`, que decide cuándo se usa.
2. Se añade o se quita el nombre en `agentic/manifest.json`.
3. Se corre `--write` y después `--audit`.
4. En una baja se busca el nombre en todo el repo, se corrige lo que lo cite y se
   añade a `forbidden_fragments`.

Un agente que solo revisa declara en `tools` sus herramientas de lectura, y de
ahí sale el modo de solo lectura de su adaptador. Un agente sin `tools`, o con
una herramienta de edición, puede escribir.

En una sesión local, una skill con el nombre de un comando de Claude Code
[lo reemplaza](https://code.claude.com/docs/en/skills). Por eso no hay aquí una
skill `goal` ni una `loop`.

## Hooks de Claude Code

`agentic/hooks/guardas.mjs` revisa los comandos y las ediciones antes de que
ocurran:

- frena lo que se llevaría el trabajo de otra sesión (`git add -A`,
  `git commit -a`, `git stash` sin ruta), una instalación de R mientras corre
  otra, la edición a mano de un adaptador y el tag de una versión cuyo commit
  tiene el CI en curso o en rojo;
- pregunta antes de escribir en una hoja de Google compartida y antes de
  instalar el paquete de R con la app abierta.

Al terminar una respuesta, otro hook avisa si quedaron más de 1,500 líneas sin
commit. Los hilos de un proyecto en la nube no corren estos hooks: ahí rige lo
que está escrito en `CLAUDE.md`.

## Otros repositorios

El [ADR 0039](adrs/0039-agentic-os-multirepo-provider-neutral.md) separa el
núcleo común a varios repositorios de las instrucciones de cada producto. Las de
Prosecnur viven en este repo y ninguna depende de una skill instalada fuera de él.
