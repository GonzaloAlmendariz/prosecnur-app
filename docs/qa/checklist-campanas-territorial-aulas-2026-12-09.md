# Checklist: campañas territoriales y de aulas, rediseño (2026-12-09)

Tipo: Checklist vivo
Estado: En curso
Fecha: 2026-12-09
Autoridad: pedido de Gonzalo del 2026-12-09; solo él da por terminado un ítem.

Pedido: las pestañas de las campañas de Material de campo se ven pobres; faltan una UI más elegante, funciones pensadas
para cada tipo de campaña, editores de calidad e impresos profesionales. Este frente toma la campaña territorial (por
cuotas y por manzanas) y la de aulas. Correo y telefónica van en otro frente.

Recorrido de base: las 24 pestañas en las prácticas `territorial_practica`, `territorial_manzanas_practica` y
`aulas_muestra`, y los PDF reales de ficha por UMP, ruteo y consolidados.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| T1 | Material de la territorial por manzanas muestra el impreso real (las páginas del PDF) en vez de la maqueta HTML: la ficha dibujaba un recuadro vacío en "C. Selección de hogares" y un mapa distinto del real | `territorial/VistaImpresa.tsx`, `api/R/collection_territorial_vista_impresa.R` | hecho: la pieza se pide a `POST /api/recopiladores/campaigns/territorial/vista-impresa` y se muestra la página rasterizada a 110 dpi; captura revisada en las dos caras |
| T2 | Revisión › Material de una UMP con las páginas reales | `territorial/MaterialDeUnaUmp.tsx` | hecho: cara 1, cara 2, ruteo y consolidados de la UMP, con su rótulo |
| T3 | Hoja de conteo por zona con el impreso real | `territorial/HojaDeConteoPorZona.tsx` | hecho: la hoja de conteo de la zona elegida; además la cabecera pasa a dos pisos (I3) |
| T4 | Origen de la muestra: la columna Encuestador avisa que se está leyendo | `territorial/UnidadesTerritoriales.tsx` | hecho: celda "Leyendo" con esqueleto mientras llega la asignación, "Sin leer" si falla |
| T5 | Códigos de resultado: fijos y propios separados, con lo que cuenta Monitoreo de cada fijo | `territorial/TablaDeCodigos.tsx` | hecho: columna "En Monitoreo" y resumen de fijos y propios |
| T6 | Pesos de tipografía pendientes (conteo, cuenta de distrito, "ir" del traspaso, código "siempre") | CSS de territorial y campañas | hecho: pesos de la medición de tipografía aplicados en los cuatro rótulos |
| I1 | Hoja de consolidados: el logo del pie sale grande y pisa la línea | `api/R/collection_territorial_papel.R` | hecho: logo de 22 mm en todo el papel territorial (`logo_npc` en `pulso_pdf_footer`); render revisado |
| I2 | Hoja de ruteo: guía cada cinco filas para escribir a mano sin saltarse renglón | `api/R/collection_territorial_papel.R` | hecho: línea marcada cada 5 filas; render revisado |
| I3 | Hoja de conteo: cabecera de dos pisos (nivel en una banda que abarca sus tres columnas) | `api/R/collection_territorial_papel_conteo.R` | hecho: render revisado |
| A1 | Aulas › Tipos de ficha: dos de las tres miniaturas salen en blanco | `catalogo/` | verificado sin defecto: las tres miniaturas se dibujan; el blanco era la espera de la primera lectura (captura de Aulas › Material › Tipos) |
| A2 | Aulas › Plantillas del equipo: tres tarjetas sueltas sobre una página vacía | `PlantillasDelEquipo.tsx`, `aulas/VistaDePlantilla.tsx`, `api/R/collection_aulas_plantilla_vista.R` | hecho: cada plantilla tiene "Vista previa" con sus hojas como en la planilla (letras de columna, números de fila), leída del mismo libro que la descarga; capturas a 1440 y 1024 revisadas |
| A3 | Aulas, diálogo "¿Actualizar desde la fuente?": dos frases casi iguales para el plan que entra y el que sale (auditoría, M54 de la pasada 8) | `ConfirmarResembrado.tsx`, `resembrado.ts` | hecho: tabla con filas "Entra" y "Sale", selección aleatoria y unidades en columnas; captura revisada |
| A4 | Aulas, Accesos › Vinculación: campos con forma de píldora (auditoría, M52 de la pasada 7) | `AccessSection.tsx` | verificado sin defecto: en la captura de hoy los campos ya salen con el borde del kit |
| A5 | Aulas, Origen › Diferencias: columnas "Antes" y "Ahora" vacías (auditoría, M53 de la pasada 7) | `OrigenDiferencias.tsx` | verificado sin defecto: ya se muestran solo cuando alguna fila cambia (`conCambios`) |
| B1 | Credenciales del equipo y carta de presentación para el trabajo de campo territorial | `api/R/collection_territorial_credenciales.R`, `territorial/CredencialesYCarta.tsx`, pestaña Material › Credenciales y carta | hecho: 8 credenciales de 85.6x54 mm por hoja A4 con marcas de corte y una carta por persona; renders revisados |
| B2 | Rendimiento de la vista impresa (Gonzalo: "que no demore demasiado") | `VistaImpresa.tsx` (`EsperaDeImpresos`), `pulso_pdf_theme.R` (logo memoizado) | hecho: sin pedidos descartados mientras llega la asignación; ruteo de 2.2 s a 0.6 s; repetición en caché en 0.1 s. El primer mapa de la sesión sigue en unos 8 s (arma la caché de Hojas de ruta) |
| B3 | Pestañas de hojas de la vista previa de plantillas partidas en dos filas (comentario de Gonzalo) | `aulas/VistaDePlantilla.tsx`, `vistaDePlantilla.css` | hecho: una sola fila con desplazamiento propio y la hoja activa a la vista; captura revisada |
| B4 | Tablas de la vista previa y del diálogo de actualización con `PulsoTable` | `VistaDePlantilla.tsx`, `ConfirmarResembrado.tsx` | hecho: contrato `tablasDelKit` en verde |
| B5 | Reemplazo de una titular "Reemplazada" sin encuestador ni estado (ADR 0149, regla 5: hereda el encuestador) | `territorial/reemplazoHeredado.ts`, `UnidadesTerritoriales.tsx`, `InspectorUmp.tsx` | hecho: el reemplazo sin asignación propia muestra al encuestador de su titular en tono secundario ("de la titular" en el inspector); con la titular "Reemplazada" y sin estado propio, la celda dice "Reemplaza a <titular>". Entrega › Plan cuenta solo titulares, así que ahí no aplica. Test `reemplazoHeredado.test.ts`; captura de Origen revisada |
| B6 | Reparto y Plan de campo con más jerarquía y estados | `modeloTablero.ts`, `modeloTableroCuotas.ts`, `TableroDeEntrega.tsx`, `tableroEntrega.css` | hecho: cada UMP del reparto lleva el estado que declaró campo (anillo en campo, punto finalizada, tachada reemplazada o anulada) y el pie del reparto lo cuenta (práctica por manzanas: 71 de 100, 19 en campo, 48 finalizadas, 4 reemplazadas); captura revisada. El plan de cuotas (`CuotaPorUnidad.tsx`) es del frente de centros poblados y no se tocó |
| B7 | Entrega › Plan por cuotas: la columna Estrato sale toda con una raya (pedido del coordinador) | `territorial/ZonasAsignadas.tsx` | hecho: no es un dato perdido. En la práctica, 75 de las 100 fichas no tienen estrato (Lima) y 25 lo tienen por lugar de nacimiento (Cusco), según el envío guardado en el `.pulso`. La celda dice "Sin estrato" en vez de la raya; captura revisada |

## Bloqueados

- (Resuelto: Gonzalo aprobó el borrado el 2026-12-09) Las maquetas HTML que el impreso real reemplazó se borraron: `MaquetaFicha.tsx`, `MaquetaDeHoja.tsx`, `MaquetaDeConteo.tsx`, `MiniaturaA4.tsx`, `MapaDeZona.tsx` (solo lo usaba `MaquetaDeHoja`), `maquetaFicha.css`, `maquetaDeHoja.css` y sus tests (`MaquetaFicha.test.tsx`, `columnasDeRuteo.test.ts`, `mapaDeZona.test.ts`). También salieron sus entradas de `conteosConMiles`, `panelesHermanosAlRas` y `readinessAnidada`. Comprobado con `grep -rn Maqueta frontend/src`: no queda ningún importador.
- (Resuelto tras traer el PR 40) El "Abrir Monitoreo" de Entrega › Traspaso territorial y el de aulas (`DeliverySection.tsx`), y el "Ir a Hojas de ruta" del vacío de Origen, usan `components/AbrirEnModulo.tsx`. El enlace dentro de la frase del aviso de muestra desactualizada queda como enlace.
