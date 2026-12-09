# Tabla de indicadores (ADR 0153 §4; F3.4 pieza 2 de la reforma de indicadores).
#
# Una fila por indicador y las columnas Total y grupos del cruce. Cada cifra y cada letra salen de
# `indicadores_resumen()` (graficos_indicadores_lamina.R), con el peso del estudio, sus mínimos de publicación (de 5 a 29
# casos se indica la base y no la cifra; con menos de 5, nada) y la regla de significancia de Analítica de esa base.
# A diferencia de las barras, admite unidades distintas y netos: cada celda lleva su unidad. Una clasificación no tiene
# cifra única y va en las barras de indicadores.
#
# Grano: personas de la base de la lámina, después de sus filtros. Denominador de cada celda: los casos con valor del
# indicador en esa columna. Las letras comparan las columnas de un mismo indicador; la columna lleva la letra que le da
# el resumen (por código del cruce), aunque la tabla la ordene como las opciones del instrumento.
#
# La lámina nativa dibuja la espec "tabla/1" (lamina_tabla.R) hasta seis columnas; con más va por la ruta anterior con
# la misma tabla nativa (reporte_plan_tabla_nativa.R). El Word dibuja la figura de respaldo, que es la misma tabla.

#' Tabla de indicadores
#'
#' @param vars Indicadores ("ind:<id>" o "base$ind:<id>"), en el orden de las filas.
#' @param cruce Variable de cruce ("base$variable"). NULL: solo la columna Total.
#' @param mostrar_significancia TRUE: letras de la prueba en las celdas y la letra de cada columna en su encabezado.
#' @param encabezado Encabezado de la columna de los indicadores.
#' @param decimales Decimales de la cifra; NULL usa los de cada indicador (o 1), como la ficha.
#' @param titulo,filtros,overrides,base Como en los demás elementos del plan.
#' @export
p_tabla_indicadores <- function(vars, cruce = NULL, mostrar_significancia = TRUE, encabezado = "Indicador", decimales = NULL,
                                titulo = NULL, filtros = list(), overrides = list(), base = list()) {
  vars <- trimws(as.character(unlist(vars %||% character(0))))
  vars <- vars[!is.na(vars) & nzchar(vars)]
  if (!length(vars)) .plan_spec_abort("p_tabla_indicadores(): elige al menos un indicador.")
  sig <- unlist(mostrar_significancia %||% TRUE)
  if (!is.logical(sig) || length(sig) != 1L || is.na(sig)) {
    .plan_spec_abort("p_tabla_indicadores(): `mostrar_significancia` es verdadero o falso.")
  }
  cruce <- trimws(as.character(unlist(cruce %||% ""))[1])
  if (!is.null(decimales)) {
    decimales <- suppressWarnings(as.integer(unlist(decimales))[1])
    if (is.na(decimales) || decimales < 0L) .plan_spec_abort("p_tabla_indicadores(): `decimales` debe ser un entero de 0 en adelante.")
  }
  enc <- .ppt_norm_text1(encabezado, blank = NULL) %||% "Indicador"
  if (!is.list(overrides)) .plan_spec_abort("`overrides` debe ser lista.")
  if (!is.list(base)) .plan_spec_abort("`base` debe ser lista.")
  el <- list(.element_type = "tabla_indicadores", vars = vars, cruce = if (is.na(cruce) || !nzchar(cruce)) NULL else cruce,
             mostrar_significancia = sig, encabezado = enc, decimales = decimales,
             titulo = .ppt_norm_text1(titulo, blank = NULL), filtros = .ppt_norm_filters(filtros), overrides = overrides, base = base)
  class(el) <- c("ppt_element", "list")
  el
}

#' La nota de la prueba de significancia de un resumen: su pie sin las notas de desviación y margen, que la tabla no muestra
#' @keywords internal
.tabla_indicadores_nota_letras <- function(r) {
  if (!isTRUE(r$letras)) return(character(0))
  nota <- setdiff(as.character(unlist(r$pie)), c(INDICADORES_PIE_DESVIACION, INDICADORES_PIE_DESVIACION_SIN_PESO, INDICADORES_PIE_MARGEN,
                                                 INDICADORES_PIE_MARGEN_SIN_PESO, INDICADORES_PIE_MARGEN_DISENO))
  # La marca ".b" de Cruces no se escribe en la tabla: la celda de 5 a 29 casos ya dice su base, y la nota de publicación
  # lo explica. Se quita la frase que la define para no describir una marca que no está.
  trimws(gsub("\\s*\"\\.b\" indica [^.]*\\.", "", nota))
}

#' Columnas del cruce: códigos, rótulos con su letra y orden del instrumento
#'
#' Los grupos se cruzan por código entre indicadores; si dos indicadores no traen los mismos códigos, falla con la causa.
#' @keywords internal
.tabla_indicadores_columnas <- function(f, rs, con_letras) {
  codigos <- vapply(rs[[1]]$grupos, function(g) as.character(g$columna), "")
  for (r in rs[-1]) {
    otros <- vapply(r$grupos, function(g) as.character(g$columna), "")
    if (!identical(otros, codigos)) {
      .plan_spec_abort(sprintf("Los indicadores de la tabla no traen los mismos grupos de \"%s\": %s y %s.", f$cruce,
                               paste(codigos, collapse = ", "), paste(otros, collapse = ", ")))
    }
  }
  letras <- vapply(rs[[1]]$grupos, function(g) as.character(g$letra %||% ""), "")
  rot <- .indicadores_lamina_rotulos(codigos, f$cruce, f$inst)
  pos <- attr(rot, "orden")
  orden <- order(ifelse(is.na(pos), .Machine$integer.max, pos), seq_along(pos))
  rotulos <- if (con_letras) ifelse(nzchar(letras), sprintf("%s (%s)", rot, letras), rot) else as.character(rot)
  list(indice = orden, rotulos = rotulos[orden])
}

#' TRUE si alguna celda publicada de algún grupo lleva letra de la prueba
#' @keywords internal
.tabla_indicadores_hay_letras <- function(rs) {
  any(vapply(rs, function(r) {
    isTRUE(r$letras) && any(vapply(r$grupos, function(g) {
      identical(as.character(g$estado %||% ""), "ok") && nzchar(trimws(as.character(g$letras %||% "")))
    }, TRUE))
  }, TRUE))
}

#' Texto de una celda: la cifra publicada con sus letras, "N casos" o nada
#' @keywords internal
.tabla_indicadores_texto <- function(celda, r, dec, con_letras) {
  c0 <- .indicadores_lamina_celda(celda, r, dec)
  letras <- trimws(as.character(celda$letras %||% ""))
  txt <- if (con_letras && identical(c0$estado, "ok") && nzchar(letras)) paste(c0$cifra, letras) else c0$cifra
  list(texto = txt, estado = c0$estado)
}

#' Render del elemento: la tabla como figura (Word y respaldo); la lámina nativa lee `pulso_espec` ("tabla/1")
#' @keywords internal
.render_tabla_indicadores <- function(el, preset_args = list()) {
  f <- .indicadores_lamina_fuente(el$vars, el$cruce, el$filtros)
  tipos <- vapply(f$indicadores, function(i) .origen_externo_chr(i$tipo), "")
  if (any(tipos == "clasificacion")) {
    ind <- f$indicadores[[which(tipos == "clasificacion")[1]]]
    .plan_spec_abort(sprintf("\"%s\" es una clasificación: no tiene una cifra por celda; va en las barras de indicadores, una barra por nivel.",
                             .origen_externo_chr(ind$nombre %||% ind$id)))
  }
  rs <- lapply(f$ids, function(id) .indicadores_lamina_resumen(f, id, f$cruce))
  # Sin ninguna celda con letra (ninguna diferencia significativa), ni letras en el encabezado ni la nota que las explica,
  # como en Cruces.
  con_letras <- isTRUE(el$mostrar_significancia %||% TRUE) && !is.null(f$cruce) && .tabla_indicadores_hay_letras(rs)
  cols <- if (is.null(f$cruce)) list(indice = integer(0), rotulos = character(0)) else .tabla_indicadores_columnas(f, rs, con_letras)
  grupos <- c("Total", cols$rotulos)
  estados <- character(0)
  filas <- lapply(seq_along(f$ids), function(i) {
    r <- rs[[i]]
    dec <- .indicadores_lamina_decimales(el$decimales, f$indicadores[[i]], r)
    celdas <- c(list(.tabla_indicadores_texto(r$total, r, dec, FALSE)),   # el Total nunca lleva letras
                lapply(cols$indice, function(j) .tabla_indicadores_texto(r$grupos[[j]], r, dec, con_letras && isTRUE(r$letras))))
    estados <<- c(estados, vapply(celdas, `[[`, "", "estado"))
    vapply(celdas, `[[`, "", "texto")
  })
  ejes <- vapply(f$indicadores, function(i) .origen_externo_chr(i$nombre %||% i$id), "")
  cifras <- matrix(unlist(filas), nrow = length(ejes), byrow = TRUE, dimnames = list(ejes, grupos))
  enc <- as.character(el$encabezado %||% "Indicador")[1]
  nota <- unique(c(if (con_letras) unlist(lapply(rs, .tabla_indicadores_nota_letras)), .indicadores_lamina_nota_publicacion(estados)))
  espec <- list(version = "tabla/1", tipo = "tabla", encabezado = enc, ejes = unname(ejes), grupos = grupos, cifras = cifras,
                nota = if (length(nota)) paste(nota, collapse = " ") else NULL)
  p <- .tabla_indicadores_ggplot(espec)
  attr(p, "pulso_espec") <- espec
  # Con más columnas de las que caben en la lámina del diseño, la ruta anterior pone la misma tabla nativa en su cajón.
  df <- data.frame(espec$ejes, cifras, check.names = FALSE, stringsAsFactors = FALSE)
  names(df) <- c(enc, grupos); rownames(df) <- NULL
  g_ <- .std_geom
  p <- .tabla_nativa_adjuntar(p, df, estilo = list(font_family = "Arial", firstcol_bold = TRUE,
                                                   ancho_in = min(11.4, g_("ancho") - g_("margen_izq") - g_("margen_der")),
                                                   ancho_col1_in = 3))
  if (!is.null(espec$nota)) attr(p, "note_outside") <- espec$nota
  p
}

#' La figura de respaldo (Word): la misma tabla dibujada, encabezado en una franja y una fila por indicador
#' @keywords internal
.tabla_indicadores_ggplot <- function(espec) {
  azul <- .std_color("azul")
  cols <- c(espec$encabezado, espec$grupos); k <- length(cols); K <- length(espec$ejes)
  celdas <- rbind(
    data.frame(x = seq_len(k), y = K + 1, txt = cols, cab = TRUE, stringsAsFactors = FALSE),
    data.frame(x = rep(seq_len(k), each = K), y = rep(rev(seq_len(K)), k),
               txt = c(espec$ejes, as.character(espec$cifras)), cab = FALSE, stringsAsFactors = FALSE))
  # La primera columna, la de los nombres, es dos veces y media más ancha que las de cifras.
  borde <- c(0, 2.5 + seq_len(k - 1L) - 1L, 2.5 + k - 1L)
  celdas$x0 <- borde[celdas$x]; celdas$x1 <- borde[celdas$x + 1L]
  celdas$x_txt <- ifelse(celdas$x == 1L, 0.1, (celdas$x0 + celdas$x1) / 2)
  celdas$hjust <- ifelse(celdas$x == 1L, 0, 0.5)
  celdas$negrita <- ifelse(celdas$cab | celdas$x == 1L, "bold", "plain")
  # La cabecera de un grupo se parte en líneas del ancho de su columna: "Séptimo ciclo" pisaba a "Octavo ciclo" (Word del
  # recetario, gráfico 140). La fila de cabecera crece lo que midan sus líneas.
  cab_g <- celdas$cab & celdas$x > 1L
  celdas$txt[cab_g] <- vapply(celdas$txt[cab_g], function(t) paste(strwrap(t, width = 9), collapse = "\n"), "")
  lineas <- max(1L, vapply(strsplit(celdas$txt[celdas$cab], "\n", fixed = TRUE), length, 1L))
  hcab <- max(1, 0.55 * lineas + 0.3)
  celdas$y0 <- ifelse(celdas$cab, K + 0.5, celdas$y - 0.5); celdas$y1 <- ifelse(celdas$cab, K + 0.5 + hcab, celdas$y + 0.5)
  celdas$y <- (celdas$y0 + celdas$y1) / 2
  g <- ggplot2::ggplot(celdas) +
    ggplot2::geom_rect(ggplot2::aes(xmin = .data$x0, xmax = .data$x1, ymin = .data$y0, ymax = .data$y1, fill = .data$cab),
                       colour = .std_color("filete"), linewidth = 0.3) +
    ggplot2::geom_text(ggplot2::aes(x = .data$x_txt, y = .data$y, label = .data$txt, hjust = .data$hjust, fontface = .data$negrita),
                       size = 9 / ggplot2::.pt, colour = azul) +
    ggplot2::scale_fill_manual(values = c(`TRUE` = .std_color("cebra"), `FALSE` = .std_color("fondo")), guide = "none") +
    ggplot2::scale_x_continuous(expand = c(0, 0)) + ggplot2::scale_y_continuous(expand = c(0, 0)) +
    ggplot2::theme_void()
  attr(g, "alto_word") <- min(6, 0.35 * (K + hcab) + 0.2)
  g
}
