# =============================================================================
# Metas de las cuotas en las salidas del avance por segmento.
#
# Un corte de Por segmento que coincide con una cuota con metas (mismo público
# y misma columna) se lee contra la meta: el PDF y el Excel muestran Meta,
# Faltan y % de la meta en vez de Parciales, Sin respuesta y % de completas.
# El Excel suma la hoja "Metas por cuota", que muestra de dónde sale cada meta:
# personas del universo por la cobertura, redondeado hacia arriba.
# =============================================================================

# Metas por categoría de la cuota con metas de ese público y esa columna, o NULL.
.mpsegm_metas_de <- function(cuotas, actor, variable) {
  for (q in cuotas %||% list()) {
    if (!identical(.mcm_chr(q$actor), actor) || !identical(.mcm_chr(q$variable), variable)) next
    metas <- q$metas %||% list()
    if (!length(metas)) return(NULL)
    v <- vapply(metas, function(m) {
      n <- suppressWarnings(as.integer(m %||% 0L)[1])
      if (is.na(n) || n < 0L) 0L else n
    }, integer(1))
    names(v) <- names(metas)
    caracter <- .monitoreo_cuota_caracter(q$caracter, if (sum(v) > 0L) sum(v) else NA_real_)$caracter
    if (!identical(caracter, "meta") || sum(v) <= 0L) return(NULL)
    return(v)
  }
  NULL
}

#' Agrega la meta de la cuota a cada corte que coincide con una.
#'
#' Cada fila recibe `meta` (0 si la categoría no tiene meta) y el total recibe
#' `meta`, `faltan` y `pct_meta`. La fila que agrupa categorías chicas lleva la
#' suma de las metas de las categorías que no se publican solas. Los cortes sin
#' cuota vuelven tal cual.
#' @keywords internal
monitoreo_segmentos_con_metas <- function(cortes, cuotas) {
  lapply(cortes %||% list(), function(q) {
    filas <- q$filas
    if (!is.data.frame(filas) || !nrow(filas)) return(q)
    metas <- .mpsegm_metas_de(cuotas, .mcm_chr(q$actor), .mcm_chr(q$variable))
    if (is.null(metas)) return(q)
    agrupa <- if ("agrupa" %in% names(filas)) as.integer(filas$agrupa) else rep(1L, nrow(filas))
    meta <- unname(metas[filas$segmento])
    meta[is.na(meta) | agrupa > 1L] <- 0L
    if (any(agrupa > 1L)) {
      sueltas <- setdiff(names(metas), filas$segmento[agrupa == 1L])
      meta[agrupa > 1L] <- sum(metas[sueltas])
    }
    filas$meta <- as.integer(meta)
    filas$faltan <- ifelse(filas$meta > 0L, pmax(filas$meta - filas$completas, 0L), NA_integer_)
    filas$pct_meta <- ifelse(filas$meta > 0L, filas$completas / filas$meta, NA_real_)
    q$filas <- filas
    total_meta <- sum(filas$meta)
    q$total$meta <- total_meta
    q$total$faltan <- sum(filas$faltan, na.rm = TRUE)
    # El avance de la cuota cuenta las completas de las categorías con meta,
    # como Avance > Por cuota.
    q$total$pct_meta <- if (total_meta > 0L) sum(filas$completas[filas$meta > 0L]) / total_meta else NA_real_
    q
  })
}

.mpsegm_con_meta <- function(corte) {
  is.data.frame(corte$filas) && "meta" %in% names(corte$filas) && isTRUE((corte$total$meta %||% 0L) > 0L)
}

#' Tabla que explica las metas de una cuota.
#'
#' `cuota` es una cuota de `monitoreo_cuotas_modelo()`; `meta_publico` la meta
#' declarada del público (o NA). Columnas: personas en el universo, % del
#' universo, cobertura, meta sin redondear (personas por cobertura) y meta. Las
#' dos últimas filas son el total y la meta del público.
#' @keywords internal
monitoreo_cuotas_tabla_metas <- function(cuota, meta_publico = NA_integer_) {
  cats <- cuota$categorias %||% list()
  categoria <- vapply(cats, function(x) .mcm_chr(x$categoria), character(1))
  personas <- vapply(cats, function(x) as.integer(x$universo %||% 0L), integer(1))
  meta <- vapply(cats, function(x) as.integer(x$meta %||% 0L), integer(1))
  total <- sum(personas)
  cobertura <- suppressWarnings(as.numeric(cuota$cobertura %||% NA)[1])
  sin_dato <- categoria == .MCU_SIN_DATO
  cob_fila <- ifelse(sin_dato, NA_real_, cobertura)
  out <- data.frame(
    Categoría = categoria,
    `Personas en el universo` = personas,
    `% del universo` = if (total > 0L) personas / total else rep(NA_real_, length(personas)),
    Cobertura = cob_fila,
    `Meta sin redondear` = personas * cob_fila,
    Meta = meta,
    check.names = FALSE, stringsAsFactors = FALSE
  )
  sin_red <- if (is.na(cobertura)) NA_real_ else sum(personas[!sin_dato]) * cobertura
  pie <- data.frame(
    Categoría = c("Total", "Meta del público"),
    `Personas en el universo` = c(total, NA_integer_),
    `% del universo` = c(if (total > 0L) 1 else NA_real_, NA_real_),
    Cobertura = c(cobertura, NA_real_),
    `Meta sin redondear` = c(sin_red, NA_real_),
    Meta = c(sum(meta), suppressWarnings(as.integer(meta_publico)[1])),
    check.names = FALSE, stringsAsFactors = FALSE
  )
  list(titulo = .mpseg_titulo_corte(list(actor = .mcm_chr(cuota$actor), variable = .mcm_chr(cuota$variable))),
       filas = out, pie = pie)
}

# Hoja "Metas por cuota": una tabla por cuota con metas, una debajo de otra.
.mpsegm_hoja_metas <- function(wb, tablas, corte_txt = "") {
  if (!length(tablas)) return(invisible(NULL))
  hoja <- "Metas por cuota"
  openxlsx::addWorksheet(wb, hoja)
  titulo <- openxlsx::createStyle(fontSize = 13, textDecoration = "bold")
  sub_st <- openxlsx::createStyle(textDecoration = "bold")
  pct <- openxlsx::createStyle(numFmt = "0.0%")
  dec <- openxlsx::createStyle(numFmt = "#,##0.0")
  ent <- openxlsx::createStyle(numFmt = "#,##0")
  total_st <- openxlsx::createStyle(textDecoration = "bold", border = "top")
  openxlsx::writeData(wb, hoja, "Metas por cuota", startRow = 1, startCol = 1)
  openxlsx::addStyle(wb, hoja, titulo, rows = 1, cols = 1)
  if (nzchar(corte_txt)) openxlsx::writeData(wb, hoja, corte_txt, startRow = 2, startCol = 1)
  fila <- 4L
  for (k in seq_along(tablas)) {
    t <- tablas[[k]]
    openxlsx::writeData(wb, hoja, t$titulo, startRow = fila, startCol = 1)
    openxlsx::addStyle(wb, hoja, sub_st, rows = fila, cols = 1)
    inicio <- fila + 1L
    openxlsx::writeDataTable(wb, hoja, t$filas, startRow = inicio, startCol = 1, tableStyle = "TableStyleLight1",
                             withFilter = FALSE, tableName = sprintf("t_metas_%d", k))
    cuerpo <- inicio + seq_len(nrow(t$filas))
    pie_filas <- max(c(inicio, cuerpo)) + seq_len(nrow(t$pie))
    openxlsx::writeData(wb, hoja, t$pie, startRow = pie_filas[[1]], startCol = 1, colNames = FALSE)
    todas <- c(cuerpo, pie_filas)
    openxlsx::addStyle(wb, hoja, ent, rows = todas, cols = c(2, 6), gridExpand = TRUE, stack = TRUE)
    openxlsx::addStyle(wb, hoja, pct, rows = todas, cols = 3:4, gridExpand = TRUE, stack = TRUE)
    openxlsx::addStyle(wb, hoja, dec, rows = todas, cols = 5, gridExpand = TRUE, stack = TRUE)
    openxlsx::addStyle(wb, hoja, total_st, rows = pie_filas[[1]], cols = 1:6, gridExpand = TRUE, stack = TRUE)
    fila <- max(pie_filas) + 3L
  }
  openxlsx::setColWidths(wb, hoja, cols = 1, widths = 44)
  openxlsx::setColWidths(wb, hoja, cols = 2:6, widths = 16)
  invisible(NULL)
}

# Tablas de "Metas por cuota" de la sesión: las cuotas con metas, con la meta
# declarada de su público. Mientras el avance se prepara, ninguna.
.mpsegm_tablas_metas_sesion <- function(sid) {
  estado <- monitoreo_cuotas_estado(sid)
  if (isTRUE(estado$preparando)) return(list())
  metas_publico <- .mcu_metas_publico(session_get(sid)$monitoreo_config$goals)
  cuotas <- Filter(function(q) identical(q$caracter, "meta") && isTRUE((q$meta %||% 0L) > 0L), estado$cuotas %||% list())
  lapply(cuotas, function(q) monitoreo_cuotas_tabla_metas(q, metas_publico[[q$actor]] %||% NA_integer_))
}
