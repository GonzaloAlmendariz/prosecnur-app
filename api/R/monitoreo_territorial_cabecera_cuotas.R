# monitoreo_territorial_cabecera_cuotas.R — la cabecera del avance con envío por cuotas (checklist de zonas Z23 b).
#
# Con envío por cuotas, Resumen mostraba dos "Faltan" para lo mismo: la meta menos las válidas (800 - 723 = 77 en el
# proyecto sintético) y la suma de lo que falta en cada celda (86). Y "Cuentan para la meta" incluía 3 encuestas de
# distritos que no tienen cuota en el envío. La cabecera sale ahora del tablero de cuotas, sin recalcular nada:
#
#   advance$cuotas_cabecera = {
#     meta,                 suma de las cuotas de las unidades (zona o sede) del envío;
#     cuentan_para_la_meta, suma de las efectivas de las unidades con cuota (`cuotas$total$efectivas`);
#     sin_cuota,            efectivas de distritos sin cuota en el envío (`cuotas$sin_zona`), aparte;
#     faltan,               lo que falta en las celdas, sin compensar entre celdas (`cuotas$total$falta`, ADR 0079);
#     excedente,            lo que sobra en celdas ya cumplidas (no compensa a otras);
#     fuera_del_filtro, sin_edad, conteos de lo que no cuenta;
#     base, denominador, nivel   rótulos de la cifra para quien la muestre.
#   }
#
# `advance$brecha` pasa a ser el mismo `faltan`: una sola cifra de "Faltan" en todo lector de la cabecera. Fuera de
# cuotas, o con el envío heredado (sexo por rango de edad, sin `total$falta`), la salida no cambia.

#' Publica la cabecera de cuotas en el avance (lo llama el motor sobre la salida del reporte, en una línea).
#' @param out la salida de `monitoreo_territorial_reportes()`.
#' @return `out` con `advance$cuotas_cabecera` y `advance$brecha` alineados al tablero de cuotas.
#' @keywords internal
monitoreo_territorial_cabecera_cuotas_publicar <- function(out) {
  cu <- if (is.list(out)) out$cuotas else NULL
  if (!is.list(cu) || !is.list(cu$total) || !is.list(out$advance)) return(out)
  cab <- monitoreo_territorial_cabecera_cuotas(cu)
  if (is.null(cab)) return(out)
  out$advance$cuotas_cabecera <- cab
  if (!is.na(cab$faltan)) out$advance$brecha <- cab$faltan
  out
}

#' La cabecera desde el tablero de cuotas. Pura.
#' @param cu el tablero (`monitoreo_territorial_cuotas_tablero()`).
#' @return list o NULL si el tablero no trae total.
#' @keywords internal
monitoreo_territorial_cabecera_cuotas <- function(cu) {
  tot <- cu$total
  # Sólo el tablero declarado (ADR 0147) publica el faltante sin compensar en su total; el heredado lo deja en las
  # zonas y su cabecera sigue como estaba.
  if (!is.list(tot) || is.null(tot$falta)) return(NULL)
  ent <- function(x) { v <- suppressWarnings(as.integer(x %||% NA_integer_)[1]); if (length(v)) v else NA_integer_ }
  list(
    schema = "monitoreo_territorial_cuotas_cabecera_v1",
    meta = ent(tot$meta),
    cuentan_para_la_meta = ent(tot$efectivas),
    sin_cuota = ent(cu$sin_zona %||% 0L),
    faltan = ent(tot$falta),
    excedente = ent(tot$excedente),
    fuera_del_filtro = ent((cu$fuera_del_filtro %||% list())$n %||% 0L),
    sin_edad = ent((cu$sin_edad %||% list())$n %||% (cu$fuera_del_filtro %||% list())$sin_edad %||% 0L),
    base = "Encuestas efectivas de las unidades con cuota, dentro del filtro de edad y con edad legible",
    denominador = "Meta del envío: suma de las cuotas de cada zona o sede",
    nivel = "estudio"
  )
}
