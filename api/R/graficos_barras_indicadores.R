# Barras de indicadores (ADR 0153 §4; F3.4 pieza 1 de la reforma de indicadores).
#
# Tres formas, todas con la cifra de `indicadores_resumen()` (graficos_indicadores_lamina.R):
#   a) dos o más indicadores sin cruce: una barra por indicador, con su total;
#   b) un indicador con cruce: una barra por grupo del cruce;
#   c) una clasificación sola: una barra por nivel, con su distribución.
# Lo que no cabe en barras se rechaza diciendo qué usar: varios indicadores con cruce (la tabla de indicadores),
# unidades distintas, un neto (tiene valores negativos), una clasificación mezclada o con cruce y bases distintas.
#
# La lámina nativa dibuja la especificación categórica (`preparar_categorica`); la barra mide la cifra sobre un tope
# común: 100 en un porcentaje, el rango del puntaje si la calculada lo declara y, en lo demás, el máximo más un 15 %.

.BARRAS_INDICADORES_ORDENES <- c("declarado", "mayor_menor")

#' Barras de indicadores
#'
#' @param vars Indicadores ("ind:<id>" o "base$ind:<id>"), en el orden de las barras.
#' @param cruce Variable de cruce ("base$variable"), solo con un indicador. NULL: sin cruce.
#' @param orden "declarado" (el de `vars`, el de las opciones del cruce o el de los niveles) o "mayor_menor".
#' @param decimales Decimales de la cifra; NULL usa los del indicador (o 1), como la ficha.
#' @param titulo,filtros,overrides,base Como en los demás elementos del plan.
#' @export
p_barras_indicadores <- function(vars, cruce = NULL, orden = c("declarado", "mayor_menor"), decimales = NULL, titulo = NULL,
                                 filtros = list(), overrides = list(), base = list()) {
  vars <- trimws(as.character(unlist(vars %||% character(0))))
  vars <- vars[!is.na(vars) & nzchar(vars)]
  if (!length(vars)) .plan_spec_abort("p_barras_indicadores(): elige al menos un indicador.")
  orden <- as.character(unlist(orden %||% "declarado"))[1]
  if (!orden %in% .BARRAS_INDICADORES_ORDENES) {
    .plan_spec_abort(sprintf("p_barras_indicadores(): el orden \"%s\" no existe; los valores son \"declarado\" y \"mayor_menor\".", orden))
  }
  cruce <- trimws(as.character(unlist(cruce %||% ""))[1])
  if (!is.null(decimales)) {
    decimales <- suppressWarnings(as.integer(unlist(decimales))[1])
    if (is.na(decimales) || decimales < 0L) .plan_spec_abort("p_barras_indicadores(): `decimales` debe ser un entero de 0 en adelante.")
  }
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  if (!is.list(base)) .plan_spec_abort("`base` debe ser lista.")
  el <- list(.element_type = "barras_indicadores", vars = vars, cruce = if (is.na(cruce) || !nzchar(cruce)) NULL else cruce,
             orden = orden, decimales = decimales, titulo = .ppt_norm_text1(titulo, blank = NULL),
             filtros = .ppt_norm_filters(filtros), overrides = overrides, base = base)
  class(el) <- c("ppt_element", "list")
  el
}

#' Rechazos que dependen de los indicadores (sus tipos y unidades), con lo que hay que usar en su lugar
#' @keywords internal
.barras_indicadores_validar <- function(f) {
  inds <- f$indicadores
  nombre <- function(ind) .origen_externo_chr(ind$nombre %||% ind$id)
  tipos <- vapply(inds, function(i) .origen_externo_chr(i$tipo), "")
  if (length(inds) > 1L && !is.null(f$cruce)) {
    .plan_spec_abort("Varios indicadores con cruce no van en barras: usa la tabla de indicadores, o deja un solo indicador.")
  }
  if (any(tipos == "neto")) {
    .plan_spec_abort(sprintf("\"%s\" es un neto: puede ser negativo y no va en barras; usa la tabla de indicadores.",
                             nombre(inds[[which(tipos == "neto")[1]]])))
  }
  if (any(tipos == "clasificacion") && length(inds) > 1L) {
    .plan_spec_abort(sprintf("\"%s\" es una clasificación: va sola en las barras, una barra por nivel, sin otros indicadores.",
                             nombre(inds[[which(tipos == "clasificacion")[1]]])))
  }
  if (any(tipos == "clasificacion") && !is.null(f$cruce)) {
    .plan_spec_abort(sprintf("\"%s\" es una clasificación: en barras va sin cruce, una barra por nivel.", nombre(inds[[1]])))
  }
  invisible(TRUE)
}

#' Tope común de las barras
#' @keywords internal
.barras_indicadores_tope <- function(rs, f, valores) {
  unidades <- vapply(rs, function(r) as.character(r$unidad %||% ""), "")
  if (all(unidades == "%")) return(100)
  rangos <- unlist(lapply(f$ids, function(id) {
    cv <- f$calculadas[[id]]
    if (is.list(cv) && identical(.origen_externo_chr(cv$regla), "puntaje") && length(cv$rango) == 2L) max(as.numeric(unlist(cv$rango))) else NULL
  }))
  if (length(rangos) == length(f$ids) && all(is.finite(rangos))) return(max(rangos))
  m <- suppressWarnings(max(valores, na.rm = TRUE))
  if (is.finite(m) && m > 0) m * 1.15 else 1
}

#' Filas de las barras (rótulo, cifra, valor, n, estado, orden declarado) según la forma
#' @keywords internal
.barras_indicadores_filas <- function(f, rs, el) {
  fila <- function(rotulo, celda, orden) data.frame(rotulo = rotulo, cifra = celda$cifra, valor = celda$valor, n = celda$n,
                                                    estado = celda$estado, orden = orden, stringsAsFactors = FALSE)
  ind1 <- f$indicadores[[1]]; r1 <- rs[[1]]
  if (identical(.origen_externo_chr(ind1$tipo), "clasificacion")) {
    t <- r1$total
    if (!identical(t$estado, "ok")) {
      .plan_spec_abort(sprintf("\"%s\" tiene %s: su distribución no se publica.", .origen_externo_chr(ind1$nombre %||% ind1$id),
                               if (is.null(t$n)) "menos de 5 casos con valor" else sprintf("%s casos con valor", t$n)))
    }
    codigos <- vapply(t$valor, function(x) as.character(x$codigo), "")
    etiquetas <- vapply(ind1$niveles %||% list(), function(l) as.character(l$etiqueta %||% NA_character_), "")
    names(etiquetas) <- vapply(ind1$niveles %||% list(), function(l) as.character(l$codigo %||% l), "")
    propias <- unname(etiquetas[codigos])
    sin_propia <- is.na(propias)
    if (any(sin_propia)) {
      del_inst <- .indicadores_lamina_rotulos(codigos[sin_propia], .origen_externo_chr(ind1$columna %||% ind1$id), f$inst,
                                              que = sprintf("los niveles de \"%s\"", .origen_externo_chr(ind1$nombre %||% ind1$id)))
      propias[sin_propia] <- del_inst
    }
    dec <- .indicadores_lamina_decimales(el$decimales, ind1, r1)
    filas <- lapply(seq_along(codigos), function(i) {
      v <- t$valor[[i]]$valor
      celda <- list(estado = "ok", cifra = .cifra_indicador_valor(v, "%", "distribucion", dec), valor = v, n = NA_real_)
      fila(propias[[i]], celda, i)
    })
    return(do.call(rbind, filas))
  }
  if (!is.null(f$cruce)) {
    codigos <- vapply(r1$grupos, function(g) as.character(g$columna), "")
    rot <- .indicadores_lamina_rotulos(codigos, f$cruce, f$inst)
    pos <- attr(rot, "orden")
    orden <- order(ifelse(is.na(pos), .Machine$integer.max, pos), seq_along(pos))
    dec <- .indicadores_lamina_decimales(el$decimales, ind1, r1)
    filas <- lapply(seq_along(codigos), function(i) fila(rot[[i]], .indicadores_lamina_celda(r1$grupos[[i]], r1, dec), match(i, orden)))
    return(do.call(rbind, filas))
  }
  filas <- lapply(seq_along(f$ids), function(i) {
    ind <- f$indicadores[[i]]
    dec <- .indicadores_lamina_decimales(el$decimales, ind, rs[[i]])
    fila(.origen_externo_chr(ind$nombre %||% ind$id), .indicadores_lamina_celda(rs[[i]]$total, rs[[i]], dec), i)
  })
  do.call(rbind, filas)
}

#' Render del elemento: la figura ggplot (Word y ruta anterior); la lámina nativa lee `pulso_espec` (categórica)
#' @keywords internal
.render_barras_indicadores <- function(el, preset_args = list()) {
  f <- .indicadores_lamina_fuente(el$vars, el$cruce, el$filtros)
  .barras_indicadores_validar(f)
  rs <- lapply(f$ids, function(id) .indicadores_lamina_resumen(f, id, f$cruce))
  unidades <- unique(vapply(rs, function(r) as.character(r$unidad %||% ""), ""))
  if (length(unidades) > 1L) {
    .plan_spec_abort(sprintf("Los indicadores de unas barras comparten unidad; aquí hay %s. Usa la tabla de indicadores.",
                             paste(sprintf("\"%s\"", ifelse(nzchar(unidades), unidades, "sin unidad")), collapse = " y ")))
  }
  filas <- .barras_indicadores_filas(f, rs, el)
  filas <- if (identical(el$orden, "mayor_menor")) filas[order(-filas$valor, filas$orden, na.last = TRUE), , drop = FALSE]
           else filas[order(filas$orden), , drop = FALSE]
  tope <- .barras_indicadores_tope(rs, f, filas$valor)
  publica <- filas$estado == "ok"
  espec <- preparar_categorica(filas$rotulo, ifelse(publica, filas$valor / tope, 0), filas$cifra,
                               n = ifelse(publica, filas$n, NA_real_), n_casos = ifelse(publica, filas$n, NA_real_),
                               residuales_al_final = FALSE, sin_ceros = FALSE, casos = FALSE)
  p <- .barras_indicadores_ggplot(filas, tope)
  attr(p, "pulso_espec") <- espec
  # La nota de publicación va al pie, junto a la base: la lámina nativa y la ruta anterior leen `note_outside`.
  nota <- .indicadores_lamina_nota_publicacion(filas$estado)
  if (!is.null(nota)) attr(p, "note_outside") <- nota
  p
}

#' La figura de respaldo: barras horizontales con la cifra al final, en el orden de la lámina
#' @keywords internal
.barras_indicadores_ggplot <- function(filas, tope) {
  d <- data.frame(rotulo = factor(filas$rotulo, levels = rev(unique(filas$rotulo))), largo = ifelse(filas$estado == "ok", filas$valor, 0),
                  cifra = filas$cifra, stringsAsFactors = FALSE)
  azul <- .std_color("azul")
  ggplot2::ggplot(d, ggplot2::aes(x = .data$rotulo, y = .data$largo)) +
    ggplot2::geom_col(fill = azul, width = 0.6) +
    ggplot2::geom_text(ggplot2::aes(label = .data$cifra), hjust = -0.15, size = 11 / ggplot2::.pt, fontface = "bold", colour = azul) +
    ggplot2::scale_y_continuous(limits = c(0, tope * 1.15), expand = c(0, 0)) +
    ggplot2::coord_flip() +
    ggplot2::theme_void() +
    ggplot2::theme(axis.text.y = ggplot2::element_text(size = 11, colour = azul, hjust = 1, margin = ggplot2::margin(r = 6)))
}
