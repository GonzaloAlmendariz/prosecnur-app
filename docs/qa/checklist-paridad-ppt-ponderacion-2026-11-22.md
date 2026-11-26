# Checklist: paridad del PPT de Gráficos con Analítica y el tablero (2026-11-22)

Tipo: Checklist de pedido con varias indicaciones
Estado: En curso
Fecha: 2026-11-22
Autoridad: Pedido de Gonzalo; sólo él da por terminado un ítem

Origen: revisión de paridad del 2026-11-22 sobre copias de `acnur_acg` y `acrconta`. Regla de fondo: una cifra con el mismo nombre sale de la misma definición en el tablero, Analítica y el PPT. Solo Gonzalo da el checklist por terminado.

| # | Indicación | Dónde vive | Estado |
|---|---|---|---|
| 1 | La media de la lámina de media y rango pondera | motor: `graficador_media_rango.R`, plan | hecho (d2f7db637) |
| 2 | `mostrar_promedio` deja fuera las no respuestas | motor: `graficos_promedio_escala.R` | hecho (d2f7db637) |
| 3 | El rango por cuantiles de media y rango pondera | motor: `graficador_media_rango.R` | hecho, con test y render leído |
| 4 | La significancia del delta usa los mismos pesos que la media | motor: `graficador_media_rango.R` | hecho, con test y render leído |
| 5 | El diagrama de caja pondera cuartiles, bigotes y chip de media | motor: `graficos_espec_numericos.R`, `graficador_boxplot.R`, plan | hecho, con test y render leído |
| 6 | El gráfico numérico pondera media, mediana y porcentaje | motor: `reporte_plan_numerico.R`, plan | hecho, con test y render leído |
| 7 | El pie declara la base del promedio cuando no es la de la lámina | motor: `graficador_barras_categoricas.R`, plan | hecho, con test y render leído |
| 8 | Una selección múltiple no publica promedio | plan: `reporte_plan_ppt.R` | hecho, con test y render leído |
| 9 | El modo delta de media y rango se dibuja | motor: `graficador_media_rango.R` | hecho, con test y render leído |
| 10 | El histograma pondera porcentajes y mediana; los conteos siguen en casos | motor: `graficador_histograma_recetario.R`, `graficador_barras_numericas.R`, plan | hecho, con test y render leído |

Comprobación: tests `test-graficador-media-rango-ponderada.R`, `test-reporte-plan-promedio-escala.R` y `test-graficos-numericos-ponderados.R`, vistos en rojo antes de cada arreglo; medición sobre una copia de `acnur_acg` con raking, contra `.resumen_numerico_w()` y el tablero; seis láminas renderizadas y leídas.

Definición única con peso: casos con valor y peso mayor que 0, media ponderada y cuantil como el primer valor cuyo peso acumulado alcanza la proporción (`api/R/graficos_estadisticos_ponderados.R`). Si se pondera se decide una vez por lámina, no por grupo del cruce.

## Fuera de este lote, por decidir

| Asunto | Cómo se comprobó |
|---|---|
| En el histograma por intervalos de `E1_age` con ancho 10, el último intervalo se rotula "82-90" y la base tiene un caso de 91 | render de `acnur_acg`; la suma de porcentajes da 1, así que el caso está contado en esa barra |
| La cifra destacada usa otra mediana ponderada | `graficos_cifra.R:11`: con empate exacto en 0.5 promedia los dos valores |
| Sin peso, las láminas interpolan el cuantil y Analítica no | `stats::quantile` tipo 7 frente a `.resumen_numerico_w()`; con 1, 2, 3, 4 dan 2.5 y 2 |
| El promedio del pie no conoce los códigos especiales configurados en Analítica | `grep codigos_solo_si_presentes api/R/reporte_plan_ppt.R` no devuelve nada; diferencias listadas en `graficos_promedio_escala.R` |
| Con peso, la caja en ggplot no dibuja los atípicos de `mostrar_outliers` | la capa usa `stat = "identity"`; la lámina nativa sí los dibuja desde la especificación |
| La prueba de significancia del delta usa el tamaño efectivo de Kish | no considera la relación entre el peso y el valor; con peso que crece con el valor puede diferir de una linealización |
