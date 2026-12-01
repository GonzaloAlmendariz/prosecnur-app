# Checklist: lobby de proyectos y varios abiertos (2026-12-01)

Tipo: Checklist QA fechado
Estado: Vigente
Fecha: 2026-12-01
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Rama `feat/lobby-multiproyecto`. Decisión en [ADR 0154](../adrs/0154-lobby-de-proyectos-y-varios-proyectos-abiertos.md).
Prototipo aprobado: https://claude.ai/artifact/3xtLPjScDT1A8ZYqXpiZST (versión 2).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Lobby: recorrido de módulos a la izquierda, selector a la derecha | `frontend/src/app/lobby/`, `BootGate.tsx` | Hecho. Visto en Electron real (captura 1 y 7) y con el simulador `?qaLobby=` a 1440x900 y 1280x720 |
| 2 | Recientes como la versión 2 del prototipo | `app/lobby/FilaReciente.tsx` | Hecho. El recuadro es el isotipo en el color del proyecto (ítem 15); el tipo de estudio no viaja en el manifest y no se escribe |
| 3 | Abiertos: tarjeta desplegada al preparar; plegadas listo, preparando y en espera | `app/lobby/TarjetaProyectoAbierto.tsx` | Hecho. "Apertura anterior" sale de `warmup.estimacion` (enmienda del ADR); en una primera apertura no hay dato y no se muestra |
| 4 | Un proceso R por proyecto | `desktop/project-hosts.cjs`, `main.cjs` | Hecho. Prueba real: el segundo proyecto corrió en su propio backend con su sid |
| 5 | Una preparación a la vez, con cola | `desktop/project-hosts.cjs` | Hecho. Prueba unitaria vista en rojo al desactivar la cola |
| 6 | Hasta tres abiertos, con aviso | `project-hosts.cjs`, `app/lobby/` | Hecho. Prueba unitaria (E_TOPE) y prueba del lobby en estado tope |
| 7 | Chip de proyectos en la barra superior | `features/project/ProjectIndicator.tsx`, `ProyectosAbiertosMenu.tsx` | Hecho. Visto en Electron real ("+1" mientras el otro se prepara) |
| 8 | Aviso "está listo" con "Entrar" | `features/project/AvisoProyectoListo.tsx` | Hecho. Visto en Electron real (captura 5) |
| 9 | Cerrar pregunta si guardar y libera el proceso | `project-hosts.cjs`, `main.cjs` | Hecho. En la prueba real el diálogo apareció para acrconta; al salir, R se apaga con SIGTERM y, si no responde, SIGKILL; si Electron muere, el backend se apaga solo (vigilante del proceso padre, `api/R/plumber_app.R`, menos de 5 s medido) |
| 10 | En desarrollo, el proxy de Vite enruta por la cookie `pulso_backend` | `frontend/vite.config.ts`, `main.cjs` | Hecho. En Electron real, `/api/project/status` vía proxy devolvió la ruta del segundo proyecto |
| 11 | Entrada automática sólo al primero | `project-hosts.cjs` | Hecho. Prueba unitaria y prueba real (el primero entró solo, el segundo no) |
| 12 | Fuera de Electron el flujo de un proyecto no cambia | `BootGate.tsx` | Hecho. Tests del BootGate de navegador siguen verdes |
| 13 | Indicador de guardado en el chip como antes (tinte ámbar o verde, "sin guardar" con su motivo, fecha del último guardado, recursos faltantes) | `features/project/ProyectosAbiertosMenu.tsx`, `proyectos-abiertos.css` | Hecho. Visto en Electron real con acrconta guardado y con un cambio; prueba vista en rojo sin el tinte |
| 14 | Un proyecto antiguo no queda "sin guardar" sólo por abrirlo | `api/R/project_pulso.R` | Hecho (decisión de Gonzalo, 2026-12-01): la migración del mapeo de códigos ya no marca cambios; prueba `test-carga-review.R` vista en rojo; acrconta abre y se prepara limpio |
| 15 | Color del proyecto en la Ficha del estudio, doce tonos sobrios | `features/estudio/SelectorColorProyecto.tsx`, `api/R/proyecto_color.R`, `app/tokens-proyecto.css` | Hecho. Doce isotipos a todo el ancho con el nombre bajo el elegido (segunda versión, pedida por Gonzalo); visto en la app a 1440 y 1024; elegir sólo el color no exige el nombre |
| 16 | El color distingue al proyecto en el selector, el chip, el menú y el aviso | `app/lobby/FilaReciente.tsx`, `TarjetaProyectoAbierto.tsx`, `ProyectosAbiertosMenu.tsx`, `AvisoProyectoListo.tsx` | Hecho. Viaja en `manifest.json` (`project_color`) para los recientes y en `/api/project/status` para los abiertos; Electron lo relee al guardar la Ficha (`projects.refresh`). Visto en el simulador del lobby |
| 17 | "Ir al selector de proyectos" no funcionaba | `desktop/project-hosts.cjs` | Hecho. Causa: el primer proyecto vivía en el backend que también sirve el lobby, y un cálculo largo de ese proyecto (Monitoreo de acreditación, 124 s en el log) dejaba la página del lobby sin respuesta. Reproducido en modo empaquetado congelando ese backend: a los 15 s la ventana seguía en el proyecto. Ahora cada proyecto tiene su propio backend y el del lobby no aloja ninguno |

## Pendiente y no verificado

- **Empaquetado**: el cambio de origen al entrar a otro proyecto (`http://127.0.0.1:<port>/`) no se probó en un build de macOS ni de Windows; sólo en Electron de desarrollo con la cookie.
- **Nombre en el chip**: el chip toma el nombre de la sesión ("acrconta") y el lobby el del manifest ("ACRCONTA").
- **El aviso "está listo" tapa los botones del pie** del Home mientras está visible.
