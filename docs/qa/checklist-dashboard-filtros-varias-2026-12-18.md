# Checklist: filtros del Dashboard con varias opciones (2026-12-18)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-12-18
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Pedido: que los filtros del tablero admitan varias opciones a la vez (por ejemplo, más de una región) en Diseño,
Vista previa y el tablero publicado, con el cálculo, las bases, las cifras, los mapas, la comparación y los avisos de
base pequeña revisados, y una barra clara con el resumen de lo elegido y un botón para quitar.

| # | Ítem | Dónde vive | Estado |
|---|------|------------|--------|
| 1 | Semántica: opciones de un mismo filtro se suman (O); filtros distintos se cruzan (Y). El tope de dos filtros cuenta preguntas, no opciones | motor `dashboard_tablero_resolver.R` (`.tablero_corte_forma`, `.tablero_filtrar`); `modelo/filtroConVarias.ts` | Hecho |
| 2 | Cálculo en vivo con varias opciones: base, n, porcentajes, cruces, conteo y casos iguales a filtrar la base a mano | `dashboard_tablero_resolver.R`; `test-dashboard-tablero-filtro-varias.R` | Hecho |
| 3 | Protección estricta: una opción por filtro (sumar dos dejaría despejar por resta una cifra oculta). El motor responde `E_TABLERO_CORTE` | `.tablero_corte_exigir_una_en_estricta`; la barra pone tope 1 | Hecho |
| 4 | Mapa y bloques sobre la propia pregunta del filtro: muestran todas las opciones y marcan las elegidas; el pie dice "con Arequipa, Puno y Cusco marcadas" | `dashboard_tablero_geo.R`, `corteDeBloque.ts`, `Barras.tsx`, `AreasOrdenadas.tsx`, `BloqueMarco.tsx` | Hecho |
| 5 | Comparar con el total, grupo vecino, diferencias y auditoría de cifras con un corte de varias opciones | `dashboard_tablero_diferencias.R`, `dashboard_tablero_grupo_vecino.R`, `dashboard_tablero_auditoria.R` | Hecho (suites geo-filtro, diferencias, grupo-vecino en verde) |
| 6 | Barra de filtros: opciones marcables con tilde, resumen "Arequipa, Puno y Cusco" con la cuenta, botón para quitar el filtro, foco con flechas | `vista/BarraFiltros.tsx`, `vista/OpcionesPlegables.tsx`, `vista/barraFiltros.css` | Hecho |
| 7 | Un filtro con varias opciones se usa solo: los otros filtros quedan apagados con su causa; con otro filtro elegido, cada uno va de a una opción | `BarraFiltros.tsx`, `alternarOpcion`, `filtroPermitido` | Hecho (decisión de este hilo: cruzar varias opciones con otro filtro multiplicaba el paquete por cada opción del otro) |
| 8 | Tablero publicado: cada combinación de opciones viaja como un estado (`dep=07,15.json`), mismo nombre en R y en el visor | `dashboard_tablero_paquete.R`, `visor-tablero/origenPaquete.ts` | Hecho (paquete de la práctica: 309 estados, cifras iguales a la Vista previa) |
| 9 | Opciones a la vez por filtro: regla común R y TS con 300 combinaciones de presupuesto (región de 11 opciones: hasta 3; filtros de 3 a 6 opciones: todas) | `modelo/opcionesALaVez.ts`, `.tablero_paquete_opciones_a_la_vez` | Hecho |
| 10 | Interruptor "Varias opciones a la vez" en Datos, Filtros (`cortes.varias_opciones`, apagado no se escribe) con lo que cuesta: "el tablero publicado pasa de 24 a 309 combinaciones de filtros" | `datos/PestanaFiltros.tsx`, `modelo/operaciones.ts`, `dashboard_tablero_modelo.R` | Hecho (decisión de este hilo: encendido para todos, los tests de publicación pasaban de 28 a 284 estados, el HTML único dejaba de armarse y el paquete de la práctica con varias opciones pesa 58 MB y tardó 7 minutos en armarse) |
| 11 | La dirección guarda varias opciones (`filtro=region:04,region:21`) en la app y en el visor; Vistas guardadas igual | `lib/navegacion/direccion.ts`, `VisorApp.tsx` | Hecho |
| 12 | Cabecera "448 casos con el filtro", fichas y pie de la imagen exportada nombran la pregunta una vez con sus opciones | `TableroModulo.tsx`, `filtrosALaVista.ts`, `AccionesEnLaApp.tsx`, `BloqueMarco.tsx`, `normalizar.ts` (`corteLeido` abre `codigos`) | Hecho |
| 13 | Publicación, Paquete: "Hasta N opciones a la vez por filtro" en "También viaja" | `publicacion/PestanaPaquete.tsx` | Hecho |
| 14 | Bloque Filtro (fichas dentro de la página) con varias opciones | `bloques/CorteBloque.tsx` | Hecho |
| 17 | Filtro por clic de un gráfico con un filtro de varias opciones activo: filtra solo por la categoría del clic y el destino lo dice (el paquete no trae esa combinación) | `lector/publicado/Resaltado.ts` (`filtrosDeLaPagina`) | Hecho (hallazgo de la revisión automática del PR 166) |
| 15 | Escenas de Recorridos con varias opciones | `modelo/operacionesDeEscenas.ts` | Fuera de alcance: las escenas siguen de a una opción por filtro (cada escena fija su filtro al armarla; el pedido era el filtro del lector) |
| 16 | Peso del visor | `scripts/visor-peso.mjs` | Bloqueado: el visor de esta rama pesa 403.8 kB comprimido contra un tope de 400 kB; la base ya venía sobre 400 (PR 159, 401.5 kB) y depende del tope de 410 kB que aprobó Gonzalo en el PR 158 |

Capturas antes y después en la carpeta del proyecto `dashboard-filtros-varias/`.
