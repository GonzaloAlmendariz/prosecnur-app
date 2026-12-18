# Checklist: Recorridos y Dashboard, integrados sin fusionarse (2026-12-17)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-17
Autoridad: pedido de Gonzalo del 2026-12-17 ("integrar sin fusionar como está ahora recorrido y Dashboard") y sus decisiones: "Sección propia dentro del Dashboard" (2026-12-17), "Presentaciones, con Dashboard" (2026-12-18) y "Separarlos en dos entregables" (2026-12-18).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Diseño deja de llevar acciones de Recorridos sueltas en su barra | `navegacion/HerramientasDeDiseno.tsx` | Reemplazado por el 9. "Grabar escena" y "Presentar" salieron de la barra; el menú "Recorridos" que los reunía también se quitó, porque el dashboard no lleva al recorrido. La barra de Dashboard queda con el interruptor de Vista previa |
| 2 | Recorridos con barra propia | `BarraDelModulo.tsx` (`identidad`), `TableroModulo.tsx` | Hecho. A la izquierda dice "Recorridos" con su ícono, su estado de guardado y deshacer; el nombre lleva a la portada |
| 3 | Recorridos con portada propia | `puentes/PortadaDeRecorridos.tsx`, `puentes/direcciones.ts` (`esPortadaDeRecorridos`) | Hecho. Entrar a la sección sin recorrido en la dirección abre la lista de recorridos del tablero: portada real, duración, qué páginas del tablero usa, "Presentar" y "Recorrido nuevo". Ya no dice si se publica con el tablero (ítem 9). Sin recorridos sigue abriendo los recorridos listos |
| 4 | Vuelta de Recorridos al tablero por una puerta simétrica | `puentes/PuenteAlTablero.tsx`, `puentes/desdeLaEscena.ts` (borrados) | Reemplazado por el 9. El menú "Dashboard" se quitó con sus archivos |
| 5 | Mismas direcciones y mismo documento | `/tablero?seccion=recorridos`; documento y paquete sin cambios | Hecho. Los enlaces guardados abren lo mismo; solo la sección sin `pestana` abre la portada en vez del primer recorrido |
| 6 | Identidad común | tono `--pulso-module-dashboard`, botones del kit | Hecho. Las dos secciones comparten tono y barra del módulo |
| 7 | Capturas antes y después | carpeta del proyecto `recorridos-dashboard-integracion/` (fuera del repo) | Hecho, 1440, 1280 y 1024 |
| 8 | El módulo se llama "Presentaciones" y Diseño pasa a "Dashboard" | `lib/modules.ts`, rótulos de precarga, Home, puertas y avisos que nombraban Diseño; `project_warmup.R` y `router_diseno_estudio.R`; enmienda del ADR 0151 | Hecho. Solo rótulos: ruta, slug, `seccion=diseno`, tono y carpeta de entregables sin cambios. Notas de versión ya publicadas sin tocar |
| 9 | El dashboard y cada recorrido son dos entregables y ninguno lleva al otro | enmienda del ADR 0151 del 2026-12-18 | Hecho. Detalle en 10 a 13 |
| 10 | El dashboard publicado sale sin recorridos | `dashboard_tablero_paquete_entrega.R` (`.tablero_documento_a_publicar`), `dashboard_tablero_paquete.R` | Hecho. Comprobado abriendo el zip publicado: `tablero.json` con 0 recorridos y el visor sin la entrada "Resumen ejecutivo" ni "Presentar desde aquí" (capturas a 1440 y 390) |
| 11 | Cada recorrido se publica aparte, en zip o HTML único | `RecorridosAPublicar.tsx`, `apiTableroPaqueteLanzar(formato, recorrido)`, `POST /paquete` con `recorrido`, catálogo `dashboard_recorrido_paquete` y `dashboard_recorrido_html` | Hecho. Publicación lista cada recorrido con "Carpeta o zip" y "Archivo HTML"; el archivo se llama con el nombre del recorrido. Un recorrido sin escenas no se publica (409 `E_TABLERO_RECORRIDO_VACIO`) y uno que no existe da 404 `E_TABLERO_RECORRIDO_NO_ESTA` |
| 12 | El paquete del recorrido abre directo en él | `indice.json` con `entrega`, `normalizar.ts`, `VisorApp.tsx`, `BarraDelRecorrido.tsx` | Hecho. Comprobado abriendo el zip publicado: abre en "Escena 1 de 8" con "Presentar" y sin "Volver al tablero" |
| 13 | En la app no hay puertas entre Dashboard y Recorridos | `TableroModulo.tsx`, `HerramientasDeDiseno.tsx`, `SeccionRecorridos.tsx`, `EditorRecorrido.tsx`, `EscenarioDeArmado.tsx`, `GrupoEncuadre.tsx`, `BloqueEditable.tsx`, `PestanaPaquete.tsx` | Hecho. Se quitaron los menús "Recorridos" y "Dashboard", "Explorar el tablero", "Ver en la página", las marcas de escenas en los bloques y la entrada de recorridos en la Vista previa |
| 14 | Pruebas | `test-dashboard-tablero-paquete-publicar-recorridos.R` y 11 suites del paquete; `recorridosAPublicar.test.tsx`, `publicacion.test.tsx`, `envolturaUnica.contract.test.ts` | Hecho. Las suites R pasan sin fallas; vitest del tablero y `gate-front` en verde |

Lo que no cambia: los paquetes publicados antes del 2026-12-18 siguen abriéndose con sus recorridos.
