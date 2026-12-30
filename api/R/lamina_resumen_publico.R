# =============================================================================
# lamina_resumen_publico.R — "Resumen de un público": un gráfico a lo ancho y tres debajo
# =============================================================================
#
# Es una composición más (reporte_slides_composicion.R): aquí solo están sus rectángulos, leídos del estándar, y el
# contrato con la plantilla, que usa la lámina de cuatro gráficos y coloca cada marcador en su sitio.

#' @keywords internal
.resumen_publico_ranuras <- function() tryCatch(.std_tipo_lamina("p_slide_resumen_publico")$ranuras, error = function(e) NULL)

#' @keywords internal
.lam_resumen_publico_geo <- function() {
  r <- .resumen_publico_ranuras()
  if (length(r) != 4L) return(NULL)
  yf <- .std_geom("contenido_y1"); a <- r[[1]]; b <- r[-1]
  anchos <- getOption("prosecnur.lam_resumen_anchos")   # `.lam_resumen_publico_ajuste`
  if (length(anchos) == 3L) {
    entre <- b[[2]]$x - b[[1]]$x - b[[1]]$w; x <- b[[1]]$x
    for (k in 1:3) { b[[k]]$x <- x; b[[k]]$w <- anchos[k]; x <- x + anchos[k] + entre }
  }
  y_h <- (a$y + a$h + b[[1]]$y) / 2
  list(titulos_en_fila = TRUE, paneles = c(list(list(x = a$x, y = a$y, w = a$w, h = a$h)), lapply(b, function(q) list(x = q$x, y = q$y, w = q$w, h = yf - q$y))),
       filetes = c(list(list(tipo = "h", x0 = a$x, x1 = a$x + a$w, y = y_h)),
                   lapply(1:2, function(k) list(tipo = "v", x = (b[[k]]$x + b[[k]]$w + b[[k + 1L]]$x) / 2, y0 = b[[k]]$y, y1 = yf))))
}

#' El estilo de los paneles: títulos desde el margen y, en la fila de abajo, los tres gráficos a la misma altura aunque una
#' pregunta ocupe dos líneas. Las demás disposiciones no cambian.
#' @keywords internal
.lam_resumen_publico_estilo <- function(estilo, geo, preguntas) {
  if (!isTRUE(geo$titulos_en_fila)) return(estilo)
  estilo$titulo_align <- "left"; w <- vapply(geo$paneles, `[[`, 0, "w"); k <- which(w < max(w))
  q <- vapply(preguntas[k], function(p) as.character(p %||% "")[1], ""); con <- !is.na(q) & nzchar(q); w_q <- w[k][con]; q <- q[con]
  estilo$fila_w <- max(w[k]); estilo$fila_lineas <- if (length(q)) max(mapply(function(p, a) as.numeric(.lam_panel_lineas(p, a, estilo$titulo_pt)), q, w_q)) else 0
  estilo
}

#' Las listas del resumen van en un solo tono, como las demás barras de un público
#'
#' Una lista toma la paleta que el estudio guarda para sus opciones; con cuatro preguntas juntas, una salía en degradé y otra en
#' un color. Las escalas conservan los suyos, que dicen algo, y las demás láminas no cambian.
#' @keywords internal
.lam_resumen_publico_un_tono <- function(espec) {
  if (is.list(espec) && identical(espec$tipo, "categorica") && isTRUE(espec$lista)) espec["colores"] <- NULL
  espec
}

#' El ancho que pide cada gráfico de la fila de abajo: sus rótulos en una línea, a 9 puntos, más su barra y su cifra
#'
#' Suman lo mismo que los tres anchos iguales. `NULL` si no hay nada que repartir.
#' @keywords internal
.lam_resumen_publico_anchos <- function(especs) {
  b <- .resumen_publico_ranuras()[-1]; total <- sum(vapply(b, `[[`, 0, "w"))
  pide <- vapply(especs[-1], function(e) {
    r <- if (is.list(e)) e$rotulos %||% e$filas$rotulo
    if (length(r) && is.list(e) && !e$tipo %in% c("pie", "escala")) max(.lam_ancho_tinta(as.character(unlist(r)), 9)) + 0.3 + 1.1 else 3
  }, 0)
  pide <- pmin(pmax(pide, 2.8), total - 2 * 2.8)
  if (diff(range(pide)) < 0.2) return(NULL)
  # Lo que sobra se reparte por igual; lo que falta sale de los que piden más que el mínimo.
  sobra <- total - sum(pide)
  if (sobra >= 0) pide + sobra / 3 else 2.8 + (pide - 2.8) * (total - 3 * 2.8) / sum(pide - 2.8)
}

#' Cómo entra el resumen en una lámina: con sus anchos iguales, con los de abajo según sus rótulos o dividido
#'
#' Si con ninguno de los dos cabe en piezas nativas, algún gráfico iría achicado entero, con letra de 6 puntos: entonces la
#' lámina se divide, salvo que el analista haya encendido "Una sola lámina".
#' @return `list(anchos, dividir, apretado)`.
#' @keywords internal
.lam_resumen_publico_ajuste <- function(especs, slide, els, titulo_de_var, enc, titulo, sub) {
  out <- list(anchos = NULL, dividir = FALSE, apretado = FALSE)
  if (!identical(slide$.slide_type, "resumen_publico") || !.lam_partir_una_lamina(slide)) return(out)
  cabe <- function(anchos, una) {
    op <- options(prosecnur.lam_una_lamina = una, prosecnur.lam_resumen_anchos = anchos); on.exit(options(op))
    all(.lam_mixta_caben(especs, .lam_resumen_publico_geo(), els, titulo_de_var, enc = enc, titulo = titulo, sub = sub))
  }
  if (cabe(NULL, FALSE)) return(out)
  otros <- .lam_resumen_publico_anchos(especs)
  if (!is.null(otros) && cabe(otros, FALSE)) { out$anchos <- otros; return(out) }
  out$apretado <- TRUE
  if (!is.null(otros) && cabe(otros, TRUE)) out$anchos <- otros
  else if (!cabe(NULL, TRUE)) out$dividir <- is.null((slide$meta %||% list())$una_lamina)
  if (!out$dividir) .pulso_aviso(.aviso_en_lamina("los cuatro gráficos no caben con sus tamaños mínimos y salen con letra más chica. Con menos opciones en cada gráfico se leen mejor."))
  out
}

#' Contrato con la plantilla. Se evalúa al cargar el paquete, antes de poder leer el estándar: los rectángulos van escritos y
#' test-lamina-resumen-publico.R comprueba que son los del estándar.
#' @keywords internal
.resumen_publico_contrato <- function() {
  caja <- function(k, x, y, w, h) list(type = "pic", type_idx = k, loc = list(left = x, top = y, width = w, height = h))
  list(layout = "4_paneles", slots = list(
    title              = list(type = "title", type_idx = 1),
    superior           = caja(2, 0.495, 1.6, 12.523, 1.85),
    inferior_izquierda = caja(1, 0.495, 3.75, 3.874, 2.5),
    inferior_centro    = caja(4, 4.819, 3.75, 3.875, 2.5),
    inferior_derecha   = caja(3, 9.144, 3.75, 3.874, 2.5),
    base               = list(type = "body", type_idx = 2, loc = list(left = 0.50, top = 7.04, width = 6.40, height = 0.25), align = "left")
  ))
}
