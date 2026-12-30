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
  q <- vapply(preguntas[k], function(p) as.character(p %||% "")[1], ""); q <- q[!is.na(q) & nzchar(q)]
  estilo$fila_w <- max(w[k]); estilo$fila_lineas <- if (length(q)) max(vapply(q, function(p) as.numeric(.lam_panel_lineas(p, estilo$fila_w, estilo$titulo_pt)), 0)) else 0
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

#' Aviso al analista: el resumen queda en una lámina porque sus gráficos salen con letra más chica que la mínima
#' @keywords internal
.lam_resumen_publico_avisar <- function(especs, slide, els, titulo_de_var, enc, titulo, sub) {
  if (!identical(slide$.slide_type, "resumen_publico") || !.lam_partir_una_lamina(slide)) return(invisible(FALSE))
  op <- options(prosecnur.lam_una_lamina = FALSE); on.exit(options(op), add = TRUE)
  if (all(.lam_mixta_caben(especs, .lam_resumen_publico_geo(), els, titulo_de_var, enc = enc, titulo = titulo, sub = sub))) return(invisible(FALSE))
  .pulso_aviso(.aviso_en_lamina("los cuatro gráficos no caben con sus tamaños mínimos y salen con letra más chica. Con menos opciones en el gráfico de arriba se leen mejor."))
  invisible(TRUE)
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
