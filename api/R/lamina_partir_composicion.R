# =============================================================================
# lamina_partir_composicion.R — la composición que no cabe se parte en láminas nativas
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT en piezas nativas. Cuando un gráfico de una lámina de dos o
# cuatro gráficos no cabía en su panel con los mínimos del estándar (barra de 0.66 cm, aire de la cifra chica), iba con
# su ggplot por rvg achicado dentro del panel. Ahora la lámina se parte como las demás láminas partidas, con el mismo
# título y "(cont.)":
#
# - cuatro gráficos: los de arriba y los de abajo en una lámina de dos gráficos lado a lado cada par, si así caben;
# - el par que no cabe, y los gráficos de una lámina de dos o tres: un gráfico por lámina, con su lámina nativa de siempre.
#
# Si alguno de los gráficos tampoco tiene lámina nativa propia, la composición sigue como antes.

#' Parte en láminas nativas la composición con algún panel que no cabe
#'
#' @param base La base que la lámina compuesta iba a escribir al pie.
#' @param declarada La base declarada por el analista (o recibida por la lámina): manda sobre la nota de cada gráfico.
#' @return El documento con las láminas nuevas, o `NULL` si no se puede partir en nativo (sigue la ruta anterior).
#' @keywords internal
.lam_partir_composicion <- function(doc, tipo, rendered, els, slide, titulo_de_var = NULL, base = NULL, declarada = NULL) {
  if (identical((slide$meta %||% list())$motor_nativo, FALSE) || .lam_partir_una_lamina(slide)) return(NULL)
  n <- length(rendered)
  if (n < 2L || n > 4L || length(els) != n) return(NULL)
  texto <- function(x) {
    if (inherits(x, "ppt_element_text")) x <- x$text
    if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  }
  titulo <- texto((slide$slots %||% list())$title %||% slide$title) %||% ""
  titulo_k <- function(k) if (k > 1L) .particion_titulo_cont(titulo) else titulo
  con_titulo <- function(k, base_k = NULL) {
    s <- slide; s$title <- titulo_k(k)
    s$slots <- utils::modifyList(s$slots %||% list(), list(title = titulo_k(k), subtitle = NULL))
    if (!is.null(base_k)) s$slots$base <- base_k
    s
  }
  # Plan de láminas: con cuatro gráficos, los de arriba y los de abajo van juntos en una lámina de dos si así caben; el
  # par que no cabe, y los gráficos de una composición de dos o tres, van uno por lámina con su lámina nativa de siempre.
  plan <- if (n == 4L) {
    unlist(lapply(list(1:2, 3:4), function(g) {
      cabe <- isTRUE(tryCatch(.lam_partir_par_cabe(rendered[g], els[g], con_titulo(1L), titulo_de_var), error = function(e) FALSE))
      if (cabe) list(g) else as.list(g)
    }), recursive = FALSE)
  } else as.list(seq_len(n))
  sueltos <- unlist(plan[lengths(plan) == 1L])
  aplica <- function(p) isTRUE(tryCatch(.lam_compositor_aplica(p, slide), error = function(e) FALSE))
  if (!all(vapply(rendered[sueltos], aplica, TRUE))) return(NULL)
  # El enunciado del panel pasa a subtítulo de su lámina (el de una variable; la divergente de varias ya lo lleva en sus filas).
  preg <- tryCatch(.lam_mixta_encabezados(lapply(rendered, .lam_espec_de), els, titulo_de_var)$preguntas, error = function(e) list())
  base_auto <- getOption("prosecnur.lam_partir_base")   # la regla de la base de la grilla (lamina_grilla_nativa.R)
  for (j in seq_along(plan)) {
    g <- plan[[j]]
    if (length(g) == 2L) {
      base_j <- texto(declarada) %||%
        (if (is.function(base_auto)) tryCatch(.lam_grilla_base(NULL, els[g], rendered[g], FALSE, base_auto)$base, error = function(e) NULL))
      doc <- .lam_composicion_mixta(doc, "graficos_2", rendered[g], els[g], con_titulo(j), titulo_de_var = titulo_de_var,
                                    base = base_j %||% base)
      next
    }
    k <- g
    sub_k <- if (length(els[[k]]$var %||% character(0)) == 1L) texto(preg[k][[1]]) else NULL
    base_k <- texto(declarada) %||% texto(els[[k]]$overrides$nota_pie %||% NULL) %||%
      texto((attr(rendered[[k]], "pulso_espec") %||% list())$nota) %||% base   # la declarada manda, como en `.lam_grilla_base`
    s <- con_titulo(j, base_k); if (!is.null(sub_k)) s$slots$subtitle <- sub_k
    doc <- .lam_slide_1_nativa(doc, rendered[[k]], s, titulo_k(j), sub_k, els[[k]], presets = NULL, layout = "Graficos2",
                               master = "Office Theme", antetitulo = texto((slide$meta %||% list())$antetitulo),
                               base_auto = function(...) base_k, nota_de = function(...) NULL, sin_pie = TRUE,
                               titulo_de_var = titulo_de_var)
  }
  .lam_partir_avisar(titulo, length(plan))
  doc
}

#' Fija, mientras se compone la lámina, si el analista pidió "Una sola lámina": entonces `.lam_perfil_plan` puede achicar
#' los paneles en piezas nativas en vez de partirla. Devuelve las opciones previas para `options()`.
#' @keywords internal
.lam_partir_opcion <- function(slide) options(prosecnur.lam_una_lamina = .lam_partir_una_lamina(slide))

#' ¿La lámina va en una sola, achicada? (`meta$una_lamina`, opción en Gráficos)
#'
#' Lo pide el analista. "Resumen de un público" nace así: reunir a un público en una lámina es lo que la define.
#' @keywords internal
.lam_partir_una_lamina <- function(slide) {
  pedido <- (slide$meta %||% list())$una_lamina
  if (is.null(pedido)) identical(slide$.slide_type, "resumen_publico") else isTRUE(pedido)
}

#' Aviso al analista (vista previa de la lámina y export): la lámina no cabía y salió partida
#' @keywords internal
.lam_partir_avisar <- function(titulo, n) {
  .pulso_aviso(sprintf(paste("%s: los gráficos no caben juntos con los tamaños mínimos de barra y de cifra, así que la lámina",
                             "sale en %d láminas. Para dejarla en una sola, achicada, activa \"Una sola lámina\" en la lámina."),
                       .lam_aviso_nombre(titulo), as.integer(n)))
}

#' ¿Dos gráficos caben lado a lado, los dos en piezas nativas?
#' @keywords internal
.lam_partir_par_cabe <- function(rendered, els, slide, titulo_de_var = NULL) {
  if (!isTRUE(.lam_compositor_aplica_mixta(rendered, slide, "graficos_2", els, titulo_de_var))) return(FALSE)
  especs <- lapply(rendered, .lam_espec_de)
  all(.lam_mixta_caben(especs, .lam_mixta_geo("graficos_2"), els, titulo_de_var, titulo = slide$title))
}

#' ¿Algún panel de la composición iría con su gráfico de respaldo?
#' @keywords internal
.lam_partir_hay_respaldo <- function(respaldo) any(lengths(respaldo %||% list()) > 0L)
