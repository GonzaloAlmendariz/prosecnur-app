# Procesamiento para la capacitación del 15/12: checklist

Autoridad: Pedido de Gonzalo (2026-12-06); sólo él da por terminado un ítem

Tipo: Checklist de trabajo
Estado: Vigente
Fecha: 2026-12-06

Pedido: cerrar Procesamiento antes de su capacitación del 15/12 en modo autónomo, con lo que verá quien se capacita primero, y armar su presentación interactiva con capturas reales y sin datos de clientes. Los pendientes salen del estado del 06/12 y de los checklists de cada rama, que siguen siendo la fuente de cada ítem.

## Ítems

| # | Ítem | Dónde vive | Estado | Cómo se comprobó |
|---|---|---|---|---|
| 1 | Este checklist | Este documento | Hecho | Creado el 2026-12-06 |
| 2 | Entorno de la nube: R por apt, app y proyecto de prueba | memoria del proyecto (`entorno-nube`) | Hecho | ggplot2 4.0.2 desde conda-forge para que las láminas se dibujen |
| 3 | Recorrido de las cinco secciones a 1366 y 1280, con capturas | `/ver-ui`, `ui-quick-check` | Hecho a 1366 (27 pestañas con el recetario) | Encontró el botón muerto "Asistente anterior", quitado |
| 4 | F3.2 Selector con grupo Indicadores | `features/graficos/VariablePicker.tsx`, `GrupoIndicadores.tsx`, `useIndicadoresDeBase.ts`, `refIndicador.ts`; `CifraGrafico.tsx`, `DatosGrafico.tsx`, `usePlanValidator.ts` | Hecho, falta que Gonzalo lo vea | Fuente: `checklist-indicadores-reforma-2026-12-01.md`, fila F3.2 |
| 5 | F3.3 Resolutor `ind:<id>` en la cobertura | `api/R/graficos_indicador_ref.R`; parámetro `resolver` de `.graficos_collect_plan_refs` | Hecho, falta que Gonzalo lo vea | `indicadores_usos` pasa `graficos$admite` a verdadero |
| 6 | F3.4 Barra, tabla de indicadores y cuadrantes | `reporte_plan_slides.R` y tipos nuevos en archivos propios | En curso | `reporte_plan_ppt.R` está congelado: barras, tabla de indicadores y cuadrantes van como tipos de lámina nuevos en archivos propios. Decisión del 2026-12-06 (modo autónomo, coordinador): las tres piezas antes del 15/12, primero las barras |
| 7 | F5.2 Margen de error con n efectivo de Kish | `indicadores_resumen_margen.R`, ficha | Hecho, falta que Gonzalo lo vea | Decisión 27 del checklist de indicadores. Revisión metodológica conforme con observaciones, todas atendidas: un 0 % o 100 % no publica "± 0.0"; con diseño declarado (`metodo = "diseno"`) no se publica margen y el pie dice por qué, porque las letras sí usan el diseño; el rótulo dice "Margen de error (95 %)". Tests de margen 23 |
| 8 | F5.3 Entre bases | | Fuera de este frente | Necesita su diseño (decisión 29: va al final) |
| 9 | Formato ACNUR 2b: línea del pie | `api/R/lamina_pie_linea.R` (nuevo), una línea de `reporte_plan_ppt.R` sin crecer | Hecho, falta que Gonzalo lo vea | Claves `pie_linea` y `pie_linea_color`. Test `test-lamina-pie-linea.R` (14) visto en rojo. Render real convertido a imagen: Pulso con la línea sobre "Base: 40"; ACNUR con `pie_linea = no` sin línea ni logo de UNHCR en la lámina de pregunta y la sección intacta; sin clave, igual que hoy |
| 10 | Formato ACNUR 2c: banda de sección | `api/R/lamina_seccion_formato.R` (nuevo), `lamina_identidad.R`, `lamina_seccion_variantes.R` | Hecho, falta que Gonzalo lo vea | Claves `seccion_estilo` (ilustracion, barra, banda) y `seccion_color`. Test `test-lamina-seccion-formato.R` (15) visto en rojo. Render real de capítulo y subcapítulo en los tres estilos, con el acento azul. Con plantilla de cliente la banda es del layout y no cambia |
| 11 | Formato ACNUR 2d: portada | `api/R/lamina_portada_formato.R` (nuevo), `lamina_identidad.R` | Hecho, falta que Gonzalo lo vea | Claves `portada_fondo`, `portada_titulo_color`, `portada_mayusculas`, `portada_acento` y `portada_logos`. Test `test-lamina-portada-formato.R` (19) visto en rojo. Render real de cuatro portadas (hoy, fondo azul con título blanco en mayúsculas y logos al pie, izquierda con acento azul, banda con logos al pie). En ACNUR el título ya leía `color_titulo_portada` y `mayusculas_titulo_portada` (estilo del título en `reporte_plan_ppt.R`). **Revisable**: con un fondo oscuro los logos y la fecha siguen en azul oscuro |
| 12 | Formato ACNUR fase 3: editor "Nuevo formato" | `api/R/graficos_formato_informe.R` (nuevo); `features/graficos/estilo/SeccionFormatoInforme.tsx` y `modeloFormatoInforme.ts` (nuevos) | Hecho, falta que Gonzalo lo vea | Pieza "Portada, sección y pie" en Identidad: cada control parte en "Del formato"; lo elegido se guarda en `estilo_cliente.formato_informe` y viaja con "Guardar como formato". Entra a `presets$base` en el export de una base, en el de todas y en la vista previa. Tests: R 13 (incluye presets enriquecidos y construidos), vitest del área 1245, tsc 0. Visto en la app a 1366x768 y 1024x600: elegir "Banda" marca "Modificado" y la pieza dice "Ajustadas" |
| 13 | Repeat 4c: catálogo del Tablero con las preguntas del repeat | `dashboard_tablero_bases*.R` | Fuera de este frente: pasa al frente del Tablero | Es del módulo Dashboard, no de Procesamiento, y arrastra `session_store.R`, el modo público y la comparación de bases del Tablero (`checklist-repeat-tabla-dependiente-2026-12-02.md`, filas 4c, 4e, 4f y 7). La capacitación de Procesamiento no lo usa |
| 14 | PPT de CCSS, ítem 14 (Likert más altos) | `lamina_escala_llenar.R` | Bloqueado | Choca con dos decisiones vigentes: el grosor común de las láminas gemelas de una batería y el centrado vertical del bloque (`checklist-ppt-defaults-ronda2-ccss-2026-11-30.md`, ítem 14). Gonzalo tiene que decir cuál cede |
| 15 | Segunda pasada: A2, A4, G2 y G3 | `checklist-procesamiento-segunda-pasada-2026-11-13.md` | Hecho, falta que Gonzalo lo vea | Cada uno con su prueba en su fila de ese checklist (commits 5ce51bba y 280abd63 para G3 y A4) |
| 16 | Verificación por área y PR | `verificador`, PR #18 | Hecho | Dos pasadas del verificador: formato ACNUR (paridad de los 48 XML del mazo sin claves) y los arreglos de la práctica (cruces, frecuencias, codificación, validación, contratos transversales). Únicos fallos, de gráficos ACNUR por el stub de rvg de la nube, repetidos sin el cambio |
| 17 | Presentación interactiva de Procesamiento | `/mnt/project-files/procesamiento/presentacion/` y artifact | Pendiente | Mismo formato que la de Material de campo |
| 18 | Plan de Procesamiento y memoria al día | `plan-revamp-procesamiento-2026-11-10.md`, memoria del proyecto | Pendiente | |

| 19 | Hallazgos de la práctica de la presentación: "Vaciar la respuesta" en un salto respondido sin corresponder | `validacion/hallazgos/modeloHallazgos.ts` | Hecho, falta que Gonzalo lo vea | Test visto en rojo sin el arreglo |
| 20 | Etiqueta editada de una recodificada en Frecuencias (vista previa y Excel) | `api/R/reporte_titulo_recod.R` (nuevo); marca `etiqueta_editada` en `.analitica_apply_label_overrides` | Hecho, falta que Gonzalo lo vea | Reproducido en rojo con acnur_acg (`D1_information_recod` seguía "(Recodificada)"); en verde, la vista previa y el archivo dicen la etiqueta editada. Sin editar, sigue "X (Recodificada)". En Cruces, una múltiple guardada en columnas por opción aún no lee la marca (no recibe `orders_list`) |
| 21 | Texto de lectura de un porcentaje: "en En" y "?." | `modeloDeIndicadores.ts` (`citaDe`) | Hecho, falta que Gonzalo lo vea | La pregunta va entre comillas; test con la etiqueta de la práctica |
| 22 | "Lo que escribieron" mostraba los textos normalizados | `api/R/codificacion_preview_textos.R` (nuevo) | Hecho, falta que Gonzalo lo vea | Cada ejemplo es la escritura más frecuente de su grupo; test |
| 23 | "Otros" en el Excel de frecuencias cuando la lista dice "Otro" | `api/R/etiqueta_otros.R` | Se mantiene | Es la regla de impresión de la opción residual, una sola para Frecuencias y el mazo (ya anotada en `checklist-entregables-arte-bases-anexos-2026-11-04.md`) |

**Pausa breve (2026-12-06, 14:38 a 14:40):** Gonzalo aclaró que se puede trabajar en paralelo siempre que cada frente se cierre entero; Procesamiento sigue hasta cerrarse. PR #18 abierto.

## Decisiones menores tomadas en el frente

| Decisión | Por qué |
|---|---|
| El validador del plan no marca "ind:<id>" como variable desconocida; un id retirado lo dice la lámina al dibujarse ("Indicador retirado") y el selector | El validador no lee el documento de indicadores; pedirlo en cada validación costaría una lectura por cambio del plan |
| La línea del pie de ACNUR no cambia de color con `pie_linea_color` | La línea es del master: recolorearla exigiría ocultar también el logo de UNHCR |
| El capítulo en banda (2c) va sobre el layout general, sin la ilustración | La banda clara cruzaría la ilustración del layout "Section Header" |
| Con fondo, acento o logos declarados (2d) la portada oculta las piezas del layout y las redibuja | Es la única forma de dar al filete el color del acento y de bajar los logos sin tocar la plantilla |
| Con diseño declarado, la ficha del indicador no publica margen de error | Un margen que no considera conglomerados junto a letras que sí lo hacen da lecturas contradictorias; revisable por Gonzalo |
| El "Otro" de una opción única admite "Otro(a)", "Otro/a" e "indique", y "Sí, especificar" deja de contar | Observaciones del revisor metodológico; el front sigue la misma tabla que el motor |
| El selector guarda la lista de indicadores de una base durante 30 segundos | Abrir varias ranuras seguidas no pide el documento cada vez, y un indicador creado en Analítica aparece al volver a Gráficos |
| En la cifra destacada se ofrecen todos los tipos salvo la clasificación | `.cifra_desde_indicador` rechaza la clasificación porque no tiene cifra única |
