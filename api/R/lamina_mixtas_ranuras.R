# =============================================================================
# lamina_mixtas_ranuras.R — más disposiciones en la composición nativa de paneles, leídas de las ranuras del estándar
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT con piezas nativas. "Tres gráficos en fila", "Dos gráficos
# asimétricos", "Dos gráficos uno sobre otro" con categóricas y "Gráfico y texto a la derecha / a la izquierda" no
# tenían composición nativa: iban enteros por la plantilla anterior, cada gráfico como ggplot por rvg y con otro marco
# (otro título, la leyenda de la torta suelta bajo el gráfico, la base dentro de cada gráfico). Ahora pasan por la misma
# composición de paneles que las de tres y cuatro gráficos (`.lam_composicion_mixta`, lamina_mixtas.R): cada ranura es
# un panel con su pregunta, los paneles se separan con filetes y la lámina lleva una base al pie.
#
# Las ranuras salen de `ppt.tipos_lamina` del estándar (una sola fuente con la plantilla de respaldo); como el panel de
# abajo de las demás mixtas, cada panel dibuja hasta el fin del contenido.

.LAM_RANURAS_TIPOS <- c(graficos_3_fila = "p_slide_3_graficos_fila", graficos_2_asimetrico = "p_slide_2_graficos_asimetrico",
                        graficos_2_vertical = "p_slide_2_graficos_vertical", text_r = "p_slide_grafico_texto_derecha",
                        text_l = "p_slide_grafico_texto_izquierda")

#' Una lámina de un gráfico con texto al lado ("Gráfico y texto a la derecha / a la izquierda")
#' @keywords internal
.lam_texto1_tipo <- function(tipo) as.character(tipo %||% "")[1] %in% c("text_r", "text_l")

#' Rectángulos de las disposiciones que se leen de las ranuras del estándar
#'
#' @return Como `.lam_mixta_geo()`: `paneles`, `filetes` y, en las de texto, `texto` (x, y, w, h de su columna). `NULL`
#'   si `tipo` no es una de estas disposiciones.
#' @keywords internal
.lam_mixta_geo_ranuras <- function(tipo) {
  id <- unname(.LAM_RANURAS_TIPOS[as.character(tipo %||% "")[1]])
  if (is.na(id)) return(NULL)
  # Un estándar propio del proyecto puede no declarar el tipo: entonces la lámina sigue por la plantilla.
  r <- tryCatch(.std_tipo_lamina(id)$ranuras, error = function(e) NULL)
  g <- Filter(function(z) identical(z$tipo, "grafico"), r); t <- Filter(function(z) identical(z$tipo, "texto"), r)
  if (!length(g)) return(NULL)
  yf <- .std_geom("contenido_y1")
  P <- function(q, k, h = yf - q$y - .lam_reserva_inferior(k)) list(x = q$x, y = q$y, w = q$w, h = h, receta = .lam_receta_ranura(k))
  if (identical(tipo, "graficos_2_vertical")) {
    # Uno sobre otro: el de arriba hasta donde empieza el de abajo (menos la calle) y el filete al medio de la calle.
    a <- g[[1]]; b <- g[[2]]; calle <- b$y - (a$y + a$h)
    return(list(paneles = list(P(a, 1L, b$y - a$y - calle), P(b, 2L)),
                filetes = list(list(tipo = "h", x0 = a$x, x1 = a$x + a$w, y = a$y + a$h + calle / 2))))
  }
  paneles <- lapply(seq_along(g), function(k) P(g[[k]], k))
  # Filete vertical al medio de cada calle entre gráficos vecinos, a todo el alto del contenido.
  filetes <- if (length(g) > 1L) lapply(seq_len(length(g) - 1L), function(k) {
    list(tipo = "v", x = (g[[k]]$x + g[[k]]$w + g[[k + 1L]]$x) / 2, y0 = min(g[[k]]$y, g[[k + 1L]]$y), y1 = yf)
  }) else list()
  out <- list(paneles = paneles, filetes = filetes)
  if (length(t)) {
    t <- t[[1]]
    # El texto arranca a la altura de la pregunta del gráfico (no centrado en su ranura) y llega hasta el fin del contenido.
    out$texto <- list(x = t$x, y = g[[1]]$y, w = t$w, h = yf - g[[1]]$y)
  }
  out
}

#' Texto, base y pie de "Gráfico y texto al lado" en la plantilla de respaldo (cuando el motor nativo está apagado)
#'
#' Lo que hacía la rama `text_r` / `text_l` de `reporte_ppt_plan`: el texto (etiqueta y texto) a su marcador, la base
#' declarada o la automática del gráfico, y el pie declarado o la nota del gráfico.
#' @keywords internal
.texto1_respaldo_textos <- function(doc, slide, contract, helpers, rendered, els, presets) {
  slots <- slide$slots %||% list()
  vacio <- function(x) is.null(x) || !length(x) || is.na(as.character(x)[1]) || !nzchar(trimws(as.character(x)[1]))
  if (!is.null(contract$slots$text)) doc <- helpers$ph_with_strict(doc, .lam_narrativo_texto(slots) %||% " ", contract$slots$text)
  base <- slots$base %||% NULL
  if (inherits(base, "ppt_element_text")) base <- base$text
  if (vacio(base) && is.function(helpers$base_auto_from_element)) {
    base <- helpers$base_auto_from_element(el = els[[1]], sufijo_auto = presets$base$args$sufijo_auto %||% NULL,
                                           formato = presets$base$args$formato %||% "Base: %s")
  }
  if (!is.null(contract$slots$base)) doc <- helpers$ph_with_strict(doc, if (vacio(base)) " " else as.character(base)[1], contract$slots$base)
  ft <- slots$footer %||% NULL
  if (vacio(ft) && is.function(helpers$note_from)) ft <- helpers$note_from(rendered[[1]], els[[1]]$overrides$nota_pie %||% els[[1]]$nota_pie %||% NULL)
  if (!is.null(contract$slots$footer)) doc <- helpers$ph_with_strict(doc, if (vacio(ft)) " " else as.character(ft)[1], contract$slots$footer)
  doc
}

#' ¿La lámina de dos gráficos en vertical se queda fuera de los paneles de las ranuras?
#'
#' Sí con dos escalas (su lámina apilada, `.lam_composicion_nativa`) y cuando algún panel no cabe en piezas nativas y
#' su gráfico no tiene lámina nativa: no se puede partir (`.lam_partir_composicion`) ni achicar en piezas nativas
#' (`.lam_miniatura_nativa`), así que sigue su ruta anterior en vez de llevar un respaldo apretado en media lámina.
#' @keywords internal
.lam_vertical_fuera_de_paneles <- function(rendered, slide, els, titulo_de_var = NULL) {
  if (.lam_compositor_aplica_paneles(rendered, slide, tipo = "p_slide_2_graficos_vertical")) return(TRUE)
  especs <- lapply(rendered, .lam_espec_de)
  if (any(vapply(especs, is.null, TRUE))) return(TRUE)
  tit <- (slide$slots %||% list())$title %||% slide$title; if (inherits(tit, "ppt_element_text")) tit <- tit$text
  tit <- if (is.character(tit) && length(tit) && !is.na(tit[1])) tit[1] else NULL
  caben <- tryCatch(.lam_mixta_caben(especs, .lam_mixta_geo("graficos_2_vertical"), els, titulo_de_var, titulo = tit), error = function(e) FALSE)
  # El que no cabe va en su lámina (partida) o achicado en piezas nativas ("Una sola lámina"): las dos piden su lámina nativa.
  !all(caben) && !all(vapply(rendered, function(p) isTRUE(tryCatch(.lam_compositor_aplica(p, slide), error = function(e) FALSE)), TRUE))
}
