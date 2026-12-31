# monitoreo_territorial_cabecera_cuotas.R — la cabecera del avance con envío por cuotas (checklist de zonas Z23 b).
#
# Con envío por cuotas, Resumen mostraba dos "Faltan" para lo mismo: la meta menos las válidas (800 - 723 = 77 en el
# proyecto sintético) y la suma de lo que falta en cada celda (86). Y "Cuentan para la meta" incluía 3 encuestas de
# distritos que no tienen cuota en el envío. La cabecera sale ahora del tablero de cuotas, sin recalcular nada:
#
#   advance$cuotas_cabecera = {
#     meta,                 suma de las cuotas de las unidades (zona o sede) del envío;
#     cuentan_para_la_meta, las encuestas que cierran una celda hasta su cuota (meta - faltan);
#     efectivas,            efectivas de las unidades con cuota (`cuotas$total$efectivas`);
#     sin_celda,            efectivas que esperan un valor (sexo, edad u otra variable) para entrar a una celda;
#     sin_cuota,            efectivas de distritos sin cuota en el envío (`cuotas$sin_zona`), aparte;
#     faltan,               lo que falta en las celdas, sin compensar entre celdas (`cuotas$total$falta`, ADR 0079);
#     excedente,            lo que sobra en celdas ya cumplidas (no compensa a otras);
#     fuera_del_filtro, sin_edad, conteos de lo que no cuenta;
#     base, denominador, nivel   rótulos de la cifra para quien la muestre.
#   }
#
# `advance$brecha` pasa a ser el mismo `faltan`: una sola cifra de "Faltan" en todo lector de la cabecera, y la brecha de
# cada distrito es la de su unidad (`monitoreo_territorial_brecha_por_unidad`). Con el envío heredado (sexo por rango
# de edad, sin `total$falta`) el faltante se suma desde sus zonas con la misma regla (`origen = "unidades"`); sin
# zonas no hay cabecera y `advance$cabecera_cuotas_ausente` dice por qué.
#
# Una sola cifra de avance: `cuentan` (en el avance, en los KPI y en cada distrito) es lo que cierra celdas, y con ella
# cuentan + brecha = meta en la barra, en Resumen, en los PDF, en la hoja de cálculo y en el enlace publicado.
# `validas` sigue siendo la efectiva de la máscara única: total = validas + no_validas.

#' Publica la cabecera de cuotas en el avance (lo llama el motor sobre la salida del reporte, en una línea).
#' @param out la salida de `monitoreo_territorial_reportes()`.
#' @return `out` con `advance$cuotas_cabecera` y `advance$brecha` alineados al tablero de cuotas.
#' @keywords internal
monitoreo_territorial_cabecera_cuotas_publicar <- function(out) {
  cu <- if (is.list(out)) out$cuotas else NULL
  if (!is.list(cu) || !is.list(cu$total) || !is.list(out$advance)) return(out)
  cab <- monitoreo_territorial_cabecera_cuotas(cu)
  if (is.null(cab)) {
    out$advance$cabecera_cuotas_ausente <- list(
      razon = "sin_faltante_por_unidad",
      message = "El tablero de cuotas no trae lo que falta por zona o sede: la cabecera no publica un Faltan.")
    return(out)
  }
  out$advance$cuotas_cabecera <- cab
  if (!is.na(cab$faltan)) out$advance$brecha <- cab$faltan
  out$advance$cuentan <- cab$cuentan_para_la_meta
  out$advance$avance_pct <- .mtcc_pct(cab$cuentan_para_la_meta, cab$meta)
  if (is.list(out$kpis)) out$kpis[c("cuentan", "avance_pct")] <- out$advance[c("cuentan", "avance_pct")]
  .mtcc_brecha_distritos(out, cu)
}

# La brecha por distrito de un reporte (avance y arriba) desde el tablero: la única aplicación, la usan el avance y el
# resumen de ruta.
.mtcc_brecha_distritos <- function(out, cu) {
  if (length(out$advance$district_progress)) out$advance$district_progress <- monitoreo_territorial_brecha_por_unidad(out$advance$district_progress, cu)
  if (length(out$district_progress)) out$district_progress <- monitoreo_territorial_brecha_por_unidad(out$district_progress, cu)
  out
}

#' La brecha por distrito del resumen de ruta (Modelo) con envío por cuotas: la misma del avance (revisión de Z24, punto
#' 3). El resumen de ruta no trae el tablero; se arma con el mismo `monitoreo_territorial_cuotas_tablero()` y la misma
#' máscara de válidas, y la brecha sale de `monitoreo_territorial_brecha_por_unidad()`. Sin envío por cuotas, o si el
#' tablero no da lo que falta por unidad (la cabecera no se publica), el reporte queda igual.
#' @param out la salida de `.monitoreo_territorial_route_summary_report()`.
#' @param report_scope sólo "route_summary" (el alcance "source" no publica avance).
#' @keywords internal
monitoreo_territorial_brecha_ruta_cuotas <- function(out, context, audit, data, tcfg, report_scope = "route_summary") {
  if (!identical(report_scope, "route_summary") || !is.list(out)) return(out)
  if (!identical((context %||% list())$envio_kind %||% "", "cuotas")) return(out)
  cu <- monitoreo_territorial_cuotas_tablero(context, audit, data, tcfg)
  if (!is.list(cu) || is.null(monitoreo_territorial_cabecera_cuotas(cu))) return(out)
  .mtcc_brecha_distritos(out, cu)
}

# Lo que falta en una unidad (zona o sede) y su excedente, sin compensar entre celdas (ADR 0079). El tablero declarado
# lo trae; el heredado (sexo por rango de edad) lo deja en sus celdas exigidas, o en sus marginales si una dimensión
# es referencial: se suma con la misma regla. NA si alguna celda exigida no tiene faltante conocido.
.mtcc_exigidas <- function(u) {
  celdas <- Filter(function(c) is.list(c) && !identical(c$caracter %||% "meta", "referencial"), u$celdas %||% list())
  c(celdas, Filter(is.list, u$marginales %||% list()))
}

.mtcc_falta <- function(u) {
  if (!is.null(u$falta)) return(suppressWarnings(as.integer(u$falta)[1]))
  ex <- .mtcc_exigidas(u)
  v <- vapply(ex, function(e) suppressWarnings(as.numeric(e$falta %||% NA)[1]), 0)
  if (anyNA(v)) NA_integer_ else as.integer(sum(v))
}

.mtcc_excedente <- function(u) {
  if (!is.null(u$excedente)) return(suppressWarnings(as.integer(u$excedente)[1]))
  ex <- .mtcc_exigidas(u)
  v <- vapply(ex, function(e) {
    ef <- suppressWarnings(as.numeric(e$efectivas %||% NA)[1]); me <- suppressWarnings(as.numeric(e$meta %||% NA)[1])
    if (is.na(ef) || is.na(me)) NA_real_ else max(0, ef - me)
  }, 0)
  if (anyNA(v)) NA_integer_ else as.integer(sum(v))
}

.mtcc_pct <- function(n, meta) if (!is.na(n) && !is.na(meta) && meta > 0) round(100 * n / meta, 1) else NA_real_

# Lo que cierra celdas de un total o de una unidad: meta - falta. Sin faltante conocido no se puede separar y quedan
# las efectivas; nunca más que ellas ni menos que 0.
.mtcc_aporte <- function(meta, falta, efectivas) {
  if (is.na(meta) || is.na(falta)) return(efectivas)
  v <- max(0L, as.integer(meta) - as.integer(falta))
  if (is.na(efectivas)) v else min(v, efectivas)
}

.mtcc_unidades <- function(cu) Filter(is.list, cu$unidades %||% cu$zonas %||% list())

.mtcc_suma <- function(xs) if (!length(xs) || anyNA(xs)) (if (length(xs)) NA_integer_ else 0L) else as.integer(sum(xs))

#' La brecha de cada distrito con envío por cuotas: la de su unidad del tablero (revisión de Z23, B2).
#'
#' Con cuotas, "brecha" del distrito no es meta - válidas: es lo que falta en las celdas de su unidad, sin compensar.
#' Si la unidad es una zona (un distrito), `brecha` = su `falta`. Si es una sede con varios distritos, el faltante no
#' se reparte por distrito: `brecha` queda NA y `falta_en` dice en qué unidad se mide. Un distrito sin unidad en el
#' envío queda con `brecha` NA y `falta_en` vacío. Pura.
#' @param dp lista de filas de distrito (`ubigeo`, `brecha`).
#' @param cu el tablero de cuotas.
#' @return las filas con `brecha`, `falta_en` y, si la unidad es el distrito, `cuentan` (las que cierran una celda) y
#'   su `avance_pct`.
#' @keywords internal
monitoreo_territorial_brecha_por_unidad <- function(dp, cu) {
  if (!is.list(dp) || !length(dp)) return(dp)
  uds <- .mtcc_unidades(cu)
  de <- list()
  for (u in uds) {
    ds <- as.character(unlist(u$zonas %||% list(u$ubigeo %||% u$id)))
    for (d in ds) de[[d]] <- list(id = .monitoreo_scalar(u$id %||% u$id_zona %||% u$ubigeo, ""), n = length(ds), falta = .mtcc_falta(u),
                                  meta = suppressWarnings(as.integer(u$meta %||% NA)[1]))
  }
  lapply(dp, function(d) {
    if (!is.list(d)) return(d)
    x <- de[[trimws(as.character(d$ubigeo %||% ""))]]
    if (is.null(x)) { d$brecha <- NA_integer_; d$falta_en <- ""; return(d) }
    d$brecha <- if (x$n == 1L) x$falta else NA_integer_
    if (x$n == 1L && !is.null(d$validas)) {
      d$cuentan <- .mtcc_aporte(x$meta, x$falta, as.integer(d$validas))
      d$avance_pct <- .mtcc_pct(d$cuentan, x$meta)
    }
    d$falta_en <- x$id
    d
  })
}

#' La cabecera desde el tablero de cuotas. Pura.
#' @param cu el tablero (`monitoreo_territorial_cuotas_tablero()`).
#' @return list o NULL si el tablero no trae total.
#' @keywords internal
monitoreo_territorial_cabecera_cuotas <- function(cu) {
  tot <- cu$total
  if (!is.list(tot)) return(NULL)
  ent <- function(x) { v <- suppressWarnings(as.integer(x %||% NA_integer_)[1]); if (length(v)) v else NA_integer_ }
  uds <- .mtcc_unidades(cu)
  # El declarado (ADR 0147) publica el faltante sin compensar en su total; el heredado lo deja en sus unidades y aquí se
  # suma con la misma regla. Sin unidades no hay de dónde sacarlo: sin cabecera (nunca un 0 por ausencia).
  if (is.null(tot$falta) && !length(uds)) return(NULL)
  faltan <- if (!is.null(tot$falta)) ent(tot$falta) else .mtcc_suma(vapply(uds, .mtcc_falta, 0L))
  excedente <- if (!is.null(tot$excedente)) ent(tot$excedente) else .mtcc_suma(vapply(uds, .mtcc_excedente, 0L))
  meta <- ent(tot$meta)
  list(
    schema = "monitoreo_territorial_cuotas_cabecera_v1",
    meta = meta,
    # Las efectivas que llenan celdas hasta su cuota: meta = cuentan_para_la_meta + faltan, y
    # efectivas = cuentan_para_la_meta + excedente + sin_celda (con todas las dimensiones exigidas).
    cuentan_para_la_meta = .mtcc_aporte(meta, faltan, ent(tot$efectivas)),
    efectivas = ent(tot$efectivas),
    aportan = .mtcc_aporte(meta, faltan, ent(tot$efectivas)), # el nombre anterior de la misma cifra
    sin_celda = ent(cu$sin_celda %||% 0L),
    sin_cuota = ent(cu$sin_zona %||% 0L),
    faltan = faltan,
    excedente = excedente,
    fuera_del_filtro = ent((cu$fuera_del_filtro %||% list())$n %||% 0L),
    sin_edad = ent((cu$sin_edad %||% list())$n %||% (cu$fuera_del_filtro %||% list())$sin_edad %||% 0L),
    origen = if (is.null(tot$falta)) "unidades" else "total",
    base = "Encuestas efectivas que cierran una celda de cuota, hasta la cuota de cada celda",
    denominador = "Meta del envío: suma de las cuotas de cada zona o sede",
    nivel = "estudio"
  )
}
