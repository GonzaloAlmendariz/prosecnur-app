# monitoreo_avance_pdf_semanas.R: la hoja "Avance por semana" de los PDF de avance al cliente (telefónico y
# Multiactor). El cliente lee el campo por semanas: cuántas encuestas entraron esta semana, cuántas la anterior y
# cómo va el acumulado. Las semanas van de lunes a domingo; la primera y la última pueden tener menos días de campo.

.MAVS_MESES <- c("ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic")

#' Las semanas de la serie diaria (`.acav_serie()`): una fila por semana de lunes a domingo, recortada a los días
#' de campo. `en_curso`: el último día de la serie es el día del corte y todavía no cierra.
#' @return data.frame(desde, hasta, dias, validas, acumulado, promedio, en_curso). `promedio` es por día de campo
#'   cerrado: el día en curso no lo baja.
#' @keywords internal
.mavs_semanas <- function(serie, en_curso = FALSE) {
  vacio <- data.frame(desde = as.Date(character()), hasta = as.Date(character()), dias = integer(), validas = numeric(),
                      acumulado = numeric(), promedio = numeric(), en_curso = logical())
  if (!is.data.frame(serie) || !nrow(serie)) return(vacio)
  lunes <- serie$fecha - ((as.POSIXlt(serie$fecha)$wday + 6L) %% 7L)
  claves <- unique(lunes)
  n <- nrow(serie)
  filas <- lapply(claves, function(l) {
    idx <- which(lunes == l)
    abierta <- isTRUE(en_curso) && n %in% idx
    cerrados <- if (abierta) setdiff(idx, n) else idx
    data.frame(desde = serie$fecha[[min(idx)]], hasta = serie$fecha[[max(idx)]], dias = length(idx),
               validas = sum(serie$completas[idx]), acumulado = serie$acumulado[[max(idx)]],
               promedio = if (length(cerrados)) sum(serie$completas[cerrados]) / length(cerrados) else NA_real_,
               en_curso = abierta)
  })
  do.call(rbind, filas)
}

#' "7 al 13 dic", "30 nov al 6 dic"; un solo día, "9 dic".
#' @keywords internal
.mavs_rango <- function(desde, hasta) {
  dia <- function(d) as.integer(format(d, "%d"))
  mes <- function(d) .MAVS_MESES[as.integer(format(d, "%m"))]
  if (identical(desde, hasta)) return(paste(dia(desde), mes(desde)))
  if (identical(mes(desde), mes(hasta))) return(sprintf("%d al %d %s", dia(desde), dia(hasta), mes(hasta)))
  sprintf("%d %s al %d %s", dia(desde), mes(desde), dia(hasta), mes(hasta))
}

# Promedio con un decimal solo si no es entero.
.mavs_promedio <- function(x) {
  if (!is.finite(x)) return("-")
  if (x == round(x)) .acav_n(x) else sprintf("%.1f", x)
}

#' Las piezas de dibujo que usa la hoja, armadas sobre las primitivas del PDF que la llama (mismo marco, tokens y
#' tipos): `tx`, `caja` y `regla` son las de ese PDF.
#' @keywords internal
.mavs_piezas <- function(m, right, ancho, suelo, tk, ty, pesos, tx, caja, regla) {
  list(
    m = m, right = right, ancho = ancho, suelo = suelo, tk = tk, ty = ty, pesos = pesos, tx = tx, caja = caja, regla = regla,
    encabezado = function(x0, x1, hy, hh) {
      caja(x0, hy - hh / 2, x1 - x0, hh, tk$tbl_header)
      regla(x0, x1, hy + hh / 2, col = tk$tbl_frame, lwd = pesos$bloque)
      regla(x0, x1, hy - hh / 2, col = tk$tbl_frame, lwd = pesos$columna)
    },
    enc = function(label, x, hy, just = "right") {
      tx(toupper(label), x, hy, size = ty$eyebrow, col = tk$soft, face = "bold", just = c(just, "center"), lineheight = 1.0)
    },
    fila_kpis = function(kpis, y, h) {
      hueco <- 0.014
      w <- (ancho - hueco * (length(kpis) - 1L)) / length(kpis)
      for (k in seq_along(kpis)) {
        pulso_pdf_kpi(m + (k - 1L) * (w + hueco), y, w, h, kpis[[k]]$rotulo, kpis[[k]]$valor, kpis[[k]]$nota %||% "",
                      tokens = tk, ty = ty, destacado = isTRUE(kpis[[k]]$destacado))
      }
    }
  )
}

#' Dibuja la hoja "Avance por semana" en la página ya abierta. `d`: `.mavs_piezas()`; `palabra`: cómo llama el
#' documento a lo que cuenta ("válidas", "completas"); `referencia`: list(rotulo, total) contra la que se mide el
#' acumulado ("Avance sobre lo previsto" y la meta, "Avance sobre el universo" y el universo), o NULL; `hora`: hasta
#' qué hora va el día en curso.
#' @keywords internal
.mavs_hoja <- function(semanas, d, palabra = "válidas", referencia = NULL, hora = "") {
  k <- nrow(semanas)
  ultima <- semanas[k, , drop = FALSE]
  anterior <- if (k > 1L) semanas[k - 1L, , drop = FALSE] else NULL
  previstas <- suppressWarnings(as.numeric((referencia %||% list())$total %||% NA_real_))
  con_meta <- length(previstas) == 1L && is.finite(previstas) && previstas > 0
  marca <- if (isTRUE(ultima$en_curso)) "*" else ""
  cambio <- if (!is.null(anterior)) ultima$validas - anterior$validas else NA_real_
  kpis <- list(
    list(rotulo = if (nzchar(marca)) "Semana en curso*" else "Última semana", valor = .acav_n(ultima$validas),
         nota = .mavs_rango(ultima$desde, ultima$hasta), destacado = TRUE),
    list(rotulo = "Semana anterior", valor = if (is.null(anterior)) "-" else .acav_n(anterior$validas),
         nota = if (is.null(anterior)) "" else .mavs_rango(anterior$desde, anterior$hasta)),
    list(rotulo = paste0("Promedio por día", marca), valor = .mavs_promedio(ultima$promedio),
         nota = if (is.null(anterior)) "" else paste(.mavs_promedio(anterior$promedio), "la semana anterior")),
    if (con_meta) {
      list(rotulo = referencia$rotulo, valor = .acav_pct(ultima$acumulado, previstas),
           nota = paste(.acav_n(ultima$acumulado), "de", .acav_n(previstas)))
    } else {
      list(rotulo = paste(paste0(toupper(substr(palabra, 1L, 1L)), substring(palabra, 2L)), "acumuladas"), valor = .acav_n(ultima$acumulado))
    }
  )
  d$fila_kpis(kpis, y = 0.665, h = 0.135)

  m <- d$m; right <- d$right; tk <- d$tk; ty <- d$ty
  d$tx(pulso_pdf_versalitas(paste("Encuestas", palabra, "por semana")), m, 0.600, size = ty$eyebrow, col = tk$soft, face = "bold")
  cols <- list(semana = m + 0.008, dias = m + 0.250, validas = m + 0.380, barra0 = m + 0.410, barra1 = m + 0.620,
               promedio = m + 0.745, acumulado = if (con_meta) m + 0.840 else right - 0.008, avance = right - 0.008)
  hy <- 0.545; hh <- 0.040
  d$encabezado(m, right, hy, hh)
  d$enc("Semana (lunes a domingo)", cols$semana, hy, "left")
  d$enc("Días de campo", cols$dias, hy)
  d$enc(palabra, cols$validas, hy)
  d$enc("Promedio por día", cols$promedio, hy)
  d$enc("Acumulado", cols$acumulado, hy)
  if (con_meta) d$enc("Avance", cols$avance, hy)
  pico <- max(1, semanas$validas)
  fila_h <- min(0.044, (hy - hh / 2 - d$suelo - 0.040) / k)
  fy <- hy - hh / 2
  for (i in seq_len(k)) {
    s <- semanas[i, , drop = FALSE]
    cy <- fy - fila_h / 2
    es_ultima <- i == k
    if (es_ultima) d$caja(m, fy - fila_h, d$ancho, fila_h, tk$tbl_zebra)
    cara <- if (es_ultima) "bold" else "plain"
    d$tx(paste0(.mavs_rango(s$desde, s$hasta), if (isTRUE(s$en_curso)) "*" else ""), cols$semana, cy, face = cara)
    d$tx(.acav_n(s$dias), cols$dias, cy, face = cara, just = c("right", "center"))
    d$tx(.acav_n(s$validas), cols$validas, cy, col = tk$navy, face = "bold", just = c("right", "center"))
    pulso_pdf_barra_progreso(cols$barra0, cy - 0.006, cols$barra1 - cols$barra0, 0.012, s$validas / pico, tokens = tk)
    d$tx(.mavs_promedio(s$promedio), cols$promedio, cy, face = cara, just = c("right", "center"))
    d$tx(.acav_n(s$acumulado), cols$acumulado, cy, face = cara, just = c("right", "center"))
    if (con_meta) d$tx(.acav_pct(s$acumulado, previstas), cols$avance, cy, face = cara, just = c("right", "center"))
    fy <- fy - fila_h
    d$regla(m, right, fy, col = if (es_ultima) tk$tbl_frame else tk$rule, lwd = if (es_ultima) d$pesos$bloque else d$pesos$fila)
  }
  if (nzchar(marca)) {
    d$tx(paste0("* Semana en curso: encuestas registradas hasta las ", hora,
                ". Su promedio por día no cuenta el día en curso."), m, fy - 0.022, size = ty$caption, col = tk$soft)
  }
  invisible(NULL)
}
