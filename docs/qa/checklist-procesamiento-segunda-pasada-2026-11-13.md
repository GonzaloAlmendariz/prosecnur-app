# Checklist: segunda pasada de Procesamiento (2026-11-13)

Tipo: Checklist QA fechado
Estado: En curso
Fecha: 2026-11-13
Autoridad: Evidencia de la ejecución que documenta; no reemplaza contratos ejecutables ni ADR aceptados

Pedido de Gonzalo: "darle una segunda pasada a todo procesamiento, esta vez a todo y seguir mejorando todo lo que sea posible con contenedores profesionales y didácticos, animación elegante, desplegables elegantes, features elegantes". Los informes de descubrimiento, con los hallazgos, las capturas y los archivos de cada paquete, están en la carpeta local no versionada `procesamiento-segunda-pasada/` del repo. Sólo Gonzalo da un ítem por terminado.

| # | Sección | Paquete | Dónde vive | Estado |
|---|---|---|---|---|
| A1 | Analítica | P1 motor: `GET /api/analitica/variables` da 500 con una lista ausente del diccionario (`router_analitica.R` ~3763), y cae en cadena Categorías, Cruces, Dimensiones y Códigos especiales | `api/R/router_analitica.R` + test | Hecho, falta que Gonzalo lo vea (commit del catálogo de variables). Con RMS el endpoint responde 200 con 227 variables; respondent sale con `lista_sin_opciones`. Dimensiones paso 2 en blanco y "Revisando" perpetuo de Códigos especiales no dependían de este error: siguen abiertos para A2 y A6 |
| A2 | Analítica | P2 errores visibles con su causa | `features/analitica` | Hecho (e0879fe38): codigos-especiales usa la base ya preparada (RMS: 2.86 s a 0.02 s en frío, 0.2 a 0.03 s en caliente); panel con lectura lenta, error con causa y sin conteo. Cambia la cifra en bases repeat: revisor-metodologico, correcto con matiz; con el ajuste del commit siguiente el conteo es el del libro (código 98 en RMS: 237 antes, 79 ahora, igual que el libro). Matices anotados: con desglose por servicio cuenta preguntas y no tablas; con hermanas independientes suma bases que el entregable no incluye. Pendientes: captura del panel a 1024/1366; src/api/analitica.ts no lee `conteo`; la cola de Plumber en Entrega sigue |
| A3 | Codificación | P3 Codificar: la cabecera ocupa 330 de 500 px y a 1024 no se ve ninguna fila | `features/codificacion/codificar` | Pendiente |
| A4 | Codificación | P4 Preguntas: inspector y paneles fuera de vista a 1024 | `features/codificacion/preguntas` | Pendiente |
| A5 | Codificación | P5 Aplicar: sin readiness con numéricas por rangos | `features/codificacion/aplicar` | Pendiente |
| A6 | Analítica | P6 asistente de Dimensiones sin rehacer (estilos en línea, confeti) | `features/analitica` (Dimensiones) | Hecho, falta que Gonzalo lo vea (47968fd9b). El paso 2 se ve completo en 50 ms (antes 0 % de opacidad hasta 2.6 s); el asistente usa el StageStepper y las cajas del kit, sin confeti. Pendiente: componentes heredados (CombinarVarsPanel, BloqueCard, VariablePill, ListaMappingEditor) con versalitas y "Missing"; "Sugerir bloques" no propone nada con RMS |
| A7 | Analítica | P7 Tablas de Frecuencias (50 frente a 171, modo Casos) | `features/analitica` (Tablas) | Pendiente |
| A8 | Analítica | P8 Entrega | `features/analitica/entrega` | Pendiente |
| A9 | Analítica | P9 Ponderación, Variables y paneles | `features/analitica` | Pendiente |
| A10 | Kit | P10 transversal (CargaDeBloque, ChromeBaseSelector, PanelDeMesa) | `frontend/src/components` | Pendiente, verificar Carga y Validación |
| C1 | Carga | P2 Bases: "Sin conteo" con 1,000 casos (C-01, diagnóstico primero) | `features/carga` | Hecho, falta que Gonzalo lo vea (commit de Bases). C-01 más C-05, C-07, C-08, C-09 y C-10. Pendiente: medida del runner (arranca con launch.R) y ver en pantalla el error de lectura y la versión anterior |
| C2 | Carga | P4 Variables: editores dentro del inspector de 330 px | `features/carga` | Pendiente |
| C3 | Carga | P5 Respuestas: fila y media a 1024 | `features/carga`, `ProcessingSheetViewer.tsx` | Pendiente |
| C4 | Carga | P8 Revisión y confirmaciones nativas (`window.confirm`) | `features/carga` | Pendiente |
| C5 | Carga | P10 Formulario y Cierre | `features/carga`, `features/validacion/cierre` | Pendiente |
| C6 | Carga | C-06 quita un control que hoy funciona | `features/carga` | Bloqueado: decide Gonzalo |
| V1 | Validación | P1 Hallazgos: pestañas que se pisan a 1024, tabla con una fila a 1366, Motivo fuera de vista | `features/validacion/hallazgos` | Hecho, falta que Gonzalo lo vea (commit de Hallazgos usable). Pendiente: a 1024x600 en reposo ninguna fila de casos se ve entera (exige recortar la cabecera, decisión de diseño); exención de `NavegadorDeCola` en `sinAcordeones` por revisar |
| V2 | Validación | P3 paneles del plan: identificación "No está en esta base" con columnas existentes (V-07, diagnóstico primero) | `features/validacion`, `validacion-v2.css` | Hecho, falta que Gonzalo lo vea (commit de identificación del caso). También corregido que los controles del operativo pintaban "Sin declarar" antes de leer lo guardado. Por decidir: retirar "Reglas que se añadirán", que repite lo que muestran los controles |
| V3 | Validación | P6 Reglas | `features/validacion/reglas` | Pendiente |
| V4 | Validación | P7 Explorar (selects nativos, "63 preguntas") | `features/validacion/tabs/explorar` | Pendiente |
| V5 | Validación | P9 Panel del caso | `features/validacion/hallazgos` | Pendiente, después de V1 |
| G1 | Gráficos | P1 overlays del kit y vista previa del Word | `features/graficos/word`, `ShortcutsModal.tsx` | Hecho, falta que Gonzalo lo vea (0570f4969). Atajos y vista previa del Word en el Dialog del kit, con estados de espera, error y vacío con motivo; Word a 1024 con la página visible. Pendiente: ver la grilla con un Word real (se probó con páginas sintéticas) y la animación de salida de Atajos (GraficosPage desmonta el modal) |
| G2 | Gráficos | P2 barra del informe, "1 aviso" en un informe vacío | `features/graficos/laminas` | Hecho, falta que Gonzalo lo vea (commit de la barra y compartir). Pendiente fuera del paquete: "Revisa el estado del plan antes de exportar" sin causa (ExportarInformeMenu), "Vaciar el plan…", y "CARGANDO…"/"APLICADO" en mayúsculas en el indicador del kit |
| G3 | Gráficos | P3 lienzo abre en la maqueta, Estructura, tira de miniaturas | `features/graficos/laminas` | Hecho (7c52da4f7), falta que Gonzalo lo vea: lienzo con la lámina real desde el lote ya pedido, Estructura con la pregunta de subtítulo, tira con miniaturas reales, insignia sin cortar. Pendiente: a 1024 la tira se pliega, no hay lote y el lienzo queda en la maqueta (opción: pedir solo la lámina activa en el marco compacto); títulos de la Estructura cortos a 1024; 0 y 1 lámina sin captura |
| G4 | Gráficos | P4 inspector (selects nativos, versalitas) | `features/graficos/laminas` | Pendiente |
| G5 | Gráficos | P5 Plantillas (contenedor, adelantos, Deshacer) | `features/graficos/plantillas` | Pendiente |
| G6 | Gráficos | P6 Reglas | `features/graficos/estiloInforme` | Pendiente |
| G7 | Gráficos | P7 Identidad ("·" y comillas angulares de `graficos_metadata.R`) | `features/graficos/estilo`, `api/R/graficos_metadata.R` | Pendiente |
| G8 | Gráficos | P8 Informe | `features/graficos/vistaGeneral` | Pendiente |
| G9 | Kit | P9 ListaPartes (franja lateral) y GlidingTabList | `frontend/src/components` | Pendiente, coordinar con el editor de formularios |
| G10 | Gráficos | P10 retirar o igualar la Biblioteca de modelos | `features/graficos/v2/timeline` | Bloqueado: decide Gonzalo |
| A11 | Analítica | QA de la oleada 1 sobre A1 (`QA_OLEADA_1.md`, H1 a H6): en Categorías la lista de respondent (408 filas) pisa el chip con "Sin etiqueta" en la misma celda; la pantalla no dice la causa (`lista_sin_opciones` sin uso en el frontend); al filtrar, el detalle sigue en la lista vieja; en Cruces el selector de pregunta sale del card a 1366; "96" se parte en dos líneas; "Preguntas 0" con 171 variables elegibles | `features/analitica/categorias`, `features/analitica/cruces`, `src/api/analitica.ts` | Pendiente de writer |
| V6 | Validación | QA de la oleada 1 sobre V1 (H7 a H11): lista de tratamientos en 242 px (1366) y 170 px (1024) por el pie de Motivo; a 1024 una fila de casos en reposo (ya anotado); el resumen de cabecera colapsa a "..."; el popover Frecuentes tapa Decisión; la tecla 2 se ignora sin aviso mientras carga | `features/validacion/hallazgos` | Pendiente, junto con V5 |
| X1 | Varios | QA de la oleada 1, menores: "Fechas de campo" apagado mientras existe la regla de periodo de campo (por confirmar); progreso del Word con "Trabajando..." repetido y modal vacío en la espera; en Carga el botón Variables cortado por el pie a 1366 y el aviso de base única sin decir dónde sí se actualiza; Reglas a 1024 con marcos desiguales (va con V3) | `features/validacion/operativo`, `features/graficos/word`, `features/carga` | Pendiente |
