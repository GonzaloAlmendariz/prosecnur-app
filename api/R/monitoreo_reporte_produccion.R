# =============================================================================
# monitoreo_reporte_produccion.R: las tablas del PDF de producción
# =============================================================================
#
# El PDF leía "Efectivas telefónicas", un nombre que la sección ya no usa, y la
# portada decía 0. Los estados salían en una fila por persona y estado, cortados
# a las 20 primeras filas. Aquí se arman las dos tablas; el dibujo sigue en
# `monitoreo_production_report_pdf()`.
# =============================================================================

#' El resumen por responsable del PDF de producción.
#'
#' @param summary el bloque "Ranking por responsable".
#' @param plataforma el bloque "Producción efectiva plataforma por responsable":
#'   de ahí salen las encuestas válidas del corte, que son las que cuentan.
#' @return el mismo resumen, con los nombres que lee el PDF.
#' @keywords internal
.mrp_resumen <- function(summary, plataforma = data.frame()) {
  if (!nrow(summary)) return(summary)
  names(summary)[names(summary) == "Tel. efectivas"] <- "Efectivas telefónicas"
  if (!"Encuestas válidas" %in% names(summary) && all(c("Responsable", "Efectivas Kobo") %in% names(plataforma)) &&
      "Responsable" %in% names(summary)) {
    summary[["Encuestas válidas"]] <- plataforma[["Efectivas Kobo"]][match(summary$Responsable, plataforma$Responsable)]
  }
  summary
}

#' Los estados del barrido: una fila por responsable y una columna por estado.
#'
#' Cada celda lleva el conteo y su porcentaje sobre los casos de la persona. Los
#' estados van del más al menos frecuente en todo el equipo.
#' @param estados el bloque "Estados por responsable", en formato largo.
#' @return un data.frame, vacío si faltan columnas.
#' @keywords internal
.mrp_estados <- function(estados) {
  if (!is.data.frame(estados) || !nrow(estados) || !all(c("Responsable", "Estado", "Casos") %in% names(estados))) return(data.frame())
  casos <- suppressWarnings(as.numeric(estados$Casos))
  casos[!is.finite(casos)] <- 0
  cruce <- tapply(casos, list(as.character(estados$Responsable), as.character(estados$Estado)), sum)
  cruce[is.na(cruce)] <- 0
  cruce <- cruce[unique(as.character(estados$Responsable)), order(-colSums(cruce), colnames(cruce)), drop = FALSE]
  total <- rowSums(cruce)
  celdas <- matrix("0", nrow(cruce), ncol(cruce), dimnames = list(NULL, colnames(cruce)))
  hay <- cruce > 0
  celdas[hay] <- sprintf("%d (%s)", as.integer(cruce[hay]), sub("%", " %", monitoreo_pct_un_decimal(100 * (cruce / total)[hay]), fixed = TRUE))
  data.frame(Responsable = rownames(cruce), Casos = as.character(as.integer(total)), celdas,
             check.names = FALSE, stringsAsFactors = FALSE, row.names = NULL)
}

#' Reparte las columnas de estados en tablas que quepan a lo ancho.
#' @keywords internal
.mrp_tramos_de_estados <- function(columnas, por_tabla = 9L) {
  estados <- setdiff(columnas, c("Responsable", "Casos"))
  if (!length(estados)) return(list())
  lapply(.mrt_paginas(length(estados), por_tabla), function(i) c("Responsable", "Casos", estados[i]))
}

#' El ancho de cada columna de una tabla, según lo que contiene.
#'
#' @param rotulos los encabezados; @param celdas las filas (data.frame).
#' @return proporciones que suman 1.
#' @keywords internal
.mrp_anchos <- function(rotulos, celdas) {
  largo_del_rotulo <- vapply(strsplit(rotulos, "\\s+"), function(p) max(nchar(p, type = "width"), 1L), numeric(1))
  largo_de_celda <- vapply(celdas, function(v) max(c(nchar(as.character(v), type = "width"), 0L), na.rm = TRUE), numeric(1))
  pesos <- pmin(pmax(largo_del_rotulo + 1, largo_de_celda, 6), 34) + 2
  unname(pesos / sum(pesos))
}

#' Un texto recortado solo si de verdad no entra en su ancho, en pulgadas.
#' @keywords internal
.mrp_ajustar <- function(texto, ancho, size, face = "plain") {
  texto <- as.character(texto %||% "")
  if (is.na(texto)) return("")
  mide <- function(x) grid::convertWidth(grid::grobWidth(grid::textGrob(x, gp = grid::gpar(fontsize = size, fontface = face))), "inches", valueOnly = TRUE)
  if (!nzchar(texto) || mide(texto) <= ancho) return(texto)
  n <- nchar(texto)
  while (n > 1L && mide(paste0(substr(texto, 1L, n), "...")) > ancho) n <- n - 1L
  paste0(trimws(substr(texto, 1L, n)), "...")
}

#' El encabezado de una columna, en las líneas que hagan falta.
#' @keywords internal
.mrp_encabezado <- function(texto, ancho, size) {
  palabras <- strsplit(as.character(texto), "\\s+")[[1]]
  lineas <- character(0)
  for (p in palabras) {
    junta <- if (length(lineas)) paste(lineas[length(lineas)], p) else p
    if (length(lineas) && identical(.mrp_ajustar(junta, ancho, size, "bold"), junta)) lineas[length(lineas)] <- junta
    else lineas <- c(lineas, .mrp_ajustar(p, ancho, size, "bold"))
  }
  lineas
}
