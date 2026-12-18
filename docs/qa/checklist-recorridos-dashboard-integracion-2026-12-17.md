# Checklist: Recorridos y Dashboard, integrados sin fusionarse (2026-12-17)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-17
Autoridad: pedido de Gonzalo del 2026-12-17 ("integrar sin fusionar como está ahora recorrido y Dashboard") y sus decisiones: "Sección propia dentro del Dashboard" (2026-12-17) y "Presentaciones, con Dashboard" (2026-12-18).

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | Diseño deja de llevar acciones de Recorridos sueltas en su barra | `navegacion/HerramientasDeDiseno.tsx`; puerta en `puentes/PuenteARecorridos.tsx` | Hecho. "Grabar escena" y "Presentar" salen de la barra y quedan en un menú "Recorridos" con dos grupos: "Desde esta vista" (grabar, presentar) y "Abrir en Recorridos" (cada recorrido y uno nuevo). La tarjeta "Escena N grabada" sigue bajo el botón |
| 2 | Recorridos con barra propia | `BarraDelModulo.tsx` (`identidad`), `TableroModulo.tsx` | Hecho. A la izquierda dice "Recorridos" con su ícono, su estado de guardado y deshacer; el nombre lleva a la portada |
| 3 | Recorridos con portada propia | `puentes/PortadaDeRecorridos.tsx`, `puentes/direcciones.ts` (`esPortadaDeRecorridos`) | Hecho. Entrar a la sección sin recorrido en la dirección abre la lista de recorridos del tablero: portada real, duración, si se publica con el tablero, qué páginas del tablero usa, "Presentar" y "Recorrido nuevo". Sin recorridos sigue abriendo los recorridos listos |
| 4 | Vuelta de Recorridos al tablero por una puerta simétrica | `puentes/PuenteAlTablero.tsx`, `puentes/desdeLaEscena.ts` | Hecho. Menú "Dashboard": "Ver la escena en el Dashboard", "Explorar el tablero con su filtro" (con la barra "Volver a la escena") y cada página. Una escena de clase (portada, separador) dice por qué no tiene página |
| 5 | Mismas direcciones y mismo documento | `/tablero?seccion=recorridos`; documento y paquete sin cambios | Hecho. Los enlaces guardados abren lo mismo; solo la sección sin `pestana` abre la portada en vez del primer recorrido |
| 6 | Identidad común | tono `--pulso-module-dashboard`, botones del kit, `MenuFlotante` del editor | Hecho. Las dos puertas son el mismo control con el ícono del destino |
| 7 | Capturas antes y después | carpeta del proyecto `recorridos-dashboard-integracion/` (fuera del repo) | Hecho, 1440, 1280 y 1024 |
| 8 | El módulo se llama "Presentaciones" y Diseño pasa a "Dashboard" | `lib/modules.ts`, rótulos de precarga, Home, puertas y avisos que nombraban Diseño; `project_warmup.R` y `router_diseno_estudio.R`; enmienda del ADR 0151 | Hecho. Solo rótulos: ruta, slug, `seccion=diseno`, tono y carpeta de entregables sin cambios. Notas de versión ya publicadas sin tocar |

Lo que no cambia: el tablero publicado sigue ofreciendo sus recorridos bajo la cabecera y "Presentar desde aquí" en cada bloque; Publicación sigue empaquetando los recorridos con el tablero.
