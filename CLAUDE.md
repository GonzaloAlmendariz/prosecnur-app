# Prosecnur

Aplicación de escritorio para investigación por encuestas: interfaz en React y TypeScript (`frontend/`), motor en R con Plumber (`api/`, paquete `prosecnurapp`) y contenedor Electron (`desktop/`). Cada estudio se guarda en un archivo `.pulso`.

Las reglas de cada zona están en `.claude/rules/` y se cargan al abrir un archivo de esa zona. La arquitectura está en `docs/arquitectura-prosecnur.md`, las decisiones en `docs/adrs/` y la identidad visual en `branding/`.

## Forma de trabajo

- Se hace lo pedido, completo. Otra mejora que aparezca en el camino se lista al final y no se toca.
- Antes de empezar, el plan en una o dos frases. Después, un aviso corto al empezar otra parte grande, al cambiar de plan o al lanzar algo lento.
- Un pedido con varias indicaciones se cierra una por una: hecha, o bloqueada con cómo se comprobó. Al hablar del avance se muestra la lista entera con su estado.
- Las dudas menores se resuelven con criterio y se anotan en el PR. Se consulta lo que cambia un concepto del producto, borra algo o usa una cuenta de Gonzalo.
- Un defecto se reproduce, se corrige en su causa y se comprueba que desapareció. Si vuelve después de dos arreglos, se propone cambiar el diseño.
- Una corrección de Gonzalo queda en el repo en el mismo PR: como prueba si se puede medir, o como una línea en la regla de su zona.
- Toda cifra declara denominador, base y nivel (estudio, facultad, aula) y sale de una sola función. Las fuentes se cruzan por identificador, nunca por rótulo ni por posición.
- Ningún número, nombre o supuesto sin fuente. Si falta el dato, se deja vacío y se dice. Un ajuste pedido sobre un estudio se resuelve para todos.
- Los subagentes sirven para partes independientes en paralelo o para una segunda mirada. No repiten una comprobación ya hecha, y lo que señalan se comprueba antes de aceptarlo.

## Comprobaciones

Se corren las pruebas de lo que cambió, una vez. No se repite lo que ya pasó, ni se mide o compara rendimiento si no se pidió. Un defecto difícil de reproducir o un cambio riesgoso (formato del `.pulso`, secretos, migraciones) se comprueba todo lo que haga falta. La suite completa la corre el CI en cada PR.

| Cambio | Comprobación |
|---|---|
| `frontend/` | `pnpm -C frontend typecheck` y `make gate-front AREA=<carpeta de features>`, más `AREA=api` si cambió `src/api` |
| `api/` | `make gate-area AREA=<prefijo> GATE_ARGS='--patron "<tema>"'` |
| Una vista | `/ver-ui`: captura a 1440x1000 y 1024x600, leída entera |
| PPT, Word, PDF o XLSX | Render a imagen, leído página por página, con la lista de las que se vieron |
| Texto que lee una persona | `node scripts/revisar-redaccion.mjs` |
| `.claude/` o `agentic/` | `node agentic/sync-agentic-os.mjs --audit` |
| Antes de empujar | `make preflight-rapido` (unos 25 segundos) |

El resultado se lee del código de salida, sin pasar el comando por `| tail` ni `| grep`. Una prueba nueva se entrega con el caso que la pone en rojo.

## Resultado visual

La mayoría de los arreglos de este repo corrige algo que se notaba al mirar el resultado.

Antes de crear, cambiar o revisar una vista se carga el skill `criterio-app-web` si está disponible. Donde difiera de estas reglas, valen estas.

- Primero una versión completa de punta a punta. El resto del tiempo se va en mirarla, ampliarla y corregir lo peor, en dos rondas como máximo. En la segunda, el agente `critico-visual` la revisa como lo haría un experto exigente.
- Una vista o una lámina nueva parte de la mejor que ya existe en su módulo: su geometría, sus controles y su tono.
- Al entregar se dice qué quedó débil y qué no se pudo comprobar.

## Arranque de la app

- `make dev-pulso PULSO=/ruta/proyecto.pulso` levanta la API (8787) y la interfaz (5173) con un proyecto abierto. `make reference-project-run REFERENCE_PROJECT=acnur_acg` usa la copia de un estudio anonimizado.
- A una vista se llega por su dirección, por ejemplo `window.__pulsoNav.ir("monitoreo/territorial/avance")`. La receta completa es `/ver-ui`.
- Antes de levantar otra copia, `make dev-status`. El backend del 8787 puede ser de Gonzalo: cada quien detiene solo lo que inició.

## Nombres equivalentes

- "Material de campo" es `features/recopiladores`, "Presentaciones" es `features/dashboard` (ruta `/tablero`) y "Formularios" es `features/xlsformEditor` (ruta `/editor-xlsform`).
- `family` en el motor y en el `.pulso` es `modo` en la interfaz.
- `frontend/src/api/client.ts` solo reexporta: una función nueva va en el archivo de su dominio.
- La Bitácora y el Planner se retiraron (ADR 0124). Las rutas antiguas redirigen y no se vuelven a usar.

## Git y PR

- Commits convencionales en español, un tema por commit, agregando archivos por nombre. Hay varias sesiones sobre el mismo checkout: nada de `git add -A`, `git commit -a` ni `git stash` sin ruta.
- Commits sin `Claude-Session`, sin `Co-Authored-By` ni mención de herramientas de IA. PR sin enlace a la sesión.
- En la nube, rama y PR: nada entra a `main` sin aprobación de Gonzalo. En su Mac se trabaja sobre `main` y se empuja solo cuando lo pide.
- El repo es público: sin datos, nombres ni capturas de clientes, sin material interno de Pulso y sin checklists ni notas de avance.
- Borrar una pantalla o un módulo pide un ADR o un pedido explícito. Las salidas generadas (PNG, XLSX, HTML) no se versionan, salvo una referencia de prueba deliberada.
- La versión vive en `api/DESCRIPTION`. Un corte se prepara con `/preparar-release` y sale con `/publicar`.

## Redacción

Rige para la app, las láminas, los documentos, los correos, los commits y el chat. Antes de escribir o corregir un texto que lee una persona, se carga el skill `criterio-redaccion` si está disponible. Donde difiera de estas reglas, valen estas.

- Cada cosa se llama por su nombre, en sustantivo: "Condiciones de apertura" y no "Qué pregunta abre a cuál"; "Vista previa" y no "Así queda". Se usa el término del oficio ("selección aleatoria" y no "sorteo"), nunca el identificador interno.
- Sin fórmulas publicitarias ni títulos que anuncian una conclusión. No se explica lo que la pantalla ya muestra: la ayuda va solo cuando el control tiene una consecuencia que no se ve. Un aviso dice la causa.
- Comillas dobles rectas. Sin comillas angulares, punto medio ni raya, y sin puntos suspensivos en rótulos. Tildes completas y número concordado: "1 aula", "2 aulas".
- Conteo y porcentaje juntos, "421 (52.6 %)"; en la barra de un gráfico, solo el porcentaje. Decimal con punto.
- "Plataforma" o "reportado en campo" cuando el dato puede venir de varias. Los avisos no nombran instituciones.
- Un documento lleva un título y, si hace falta, una línea de versión y fecha. El que reproduce otro conserva sus palabras y su orden. Un recuadro, una nota, un resumen o una guía de lectura que nadie pidió se quita, y las tablas y los títulos van sin colores de marca ni adornos.
- Los textos para terceros son formales, amables y en prosa, sin emojis, reproches, errores propios ni detalles que nadie acordó.

## Respuestas a Gonzalo

- En español, de tú, con palabras llanas y literales. Un nombre interno se explica la primera vez; algo difícil lleva un ejemplo con datos del caso.
- Primero el resultado, luego lo que falta y lo que se necesita de él. No se cuenta todo lo que se hizo.
- Una decisión se plantea con sus opciones, lo que cambia con cada una y la recomendada.
