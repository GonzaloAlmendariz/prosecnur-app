# Cuartiles de una celda del resumen (ADR 0153, F2.5)
#
# Solo los indicadores cuya celda se resume con un valor numérico por caso
# (promedio, mediana o razón por caso) publican p25, p50, p75, mínimo y máximo.
# Base: los mismos casos con valor y el mismo peso que la media de la celda
# (denominador `n` de la celda). Los cuantiles son ponderados
# (`.indicadores_cuantil_ponderado`, la regla de la mediana de la cifra); mínimo
# y máximo son los extremos del valor por caso, sin ponderar. Porcentaje, neto,
# clasificación, total y distribución no los tienen: los cinco son NULL.
# `.indicadores_resumen_publicar` los deja en NULL salvo en estado "ok".

.indicadores_resumen_cuartiles <- function(ctx, ys, ws) {
  r <- ctx$resumen
  aplica <- r %in% c("promedio", "mediana") || (identical(r, "razon") && identical(ctx$razon_modo, "por_caso"))
  if (!aplica || !length(ys)) return(list(p25 = NULL, p50 = NULL, p75 = NULL, minimo = NULL, maximo = NULL))
  list(p25 = .indicadores_cuantil_ponderado(ys, ws, 0.25),
       p50 = .indicadores_cuantil_ponderado(ys, ws, 0.5),
       p75 = .indicadores_cuantil_ponderado(ys, ws, 0.75),
       minimo = min(ys), maximo = max(ys))
}
