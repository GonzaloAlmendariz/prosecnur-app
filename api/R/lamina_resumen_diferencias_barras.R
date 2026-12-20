# =============================================================================
# lamina_resumen_diferencias_barras.R — la síntesis de diferencias: una fila por diferencia con dos barras (G3)
# =============================================================================
#
# Decisión G3 (2026-12-19). Cada fila nombra la pregunta y, debajo, el cruce y el grupo; a la derecha, dos barras con su
# cifra: la del grupo en azul marino y la del total de la pregunta en gris. Si el grupo está arriba o abajo del total se
# ve en las barras: no hay triángulos, pastillas ni naranja. Las filas van agrupadas por capítulo (rótulo en versalitas
# coral). Si no caben, siguen en otra lámina con el mismo título y el capítulo que continúa repite su rótulo. Al pie, la
# regla con la que se formó (`espec$nota`, `.resumen_dif_nota`) y la base.
#
# Todo en piezas nativas y editables, agrupadas como `prosecnur:grafico:resumen_diferencias`. Nombres de las formas:
# `resumen:leyenda:*`, `resumen:capitulo`, `resumen:franja`, `resumen:pregunta`, `resumen:grupo`, `resumen:barra:grupo`,
# `resumen:barra:total`, `resumen:cifra:grupo` y `resumen:cifra:total`.

.LAM_SINTESIS <- list(
  w_txt = 6.1,        # ancho del texto de la fila (in)
  sep = 0.35,         # entre el texto y las barras
  w_cifra = 0.75,     # lugar de la cifra a la derecha de la barra más larga
  pt_pregunta = 11, pt_grupo = 10, pt_cifra = 11, pt_leyenda = 10,
  barra = 0.15, hueco = 0.05,  # alto de cada barra y espacio entre las dos
  fila_min = 0.6,     # alto mínimo de una fila
  capitulo = 0.36,    # alto del rótulo del capítulo
  leyenda = 0.34      # alto de la leyenda bajo el título
)

#' Geometría horizontal de la síntesis
#' @keywords internal
.lam_sintesis_x <- function() {
  S <- .LAM_SINTESIS; g <- .std_geom
  x0 <- g("margen_izq"); x1 <- g("ancho") - g("margen_der") - 0.1
  xb0 <- x0 + S$w_txt + S$sep
  list(x0 = x0, x1 = x1, xb0 = xb0, largo = x1 - S$w_cifra - xb0)
}

#' Líneas de una fila: la pregunta (hasta dos) y el cruce con el grupo (hasta dos), y el alto que piden
#' @keywords internal
.lam_sintesis_fila_medida <- function(fila) {
  S <- .LAM_SINTESIS; w <- S$w_txt - 0.15
  preg <- .lam_tyc_envolver(fila$pregunta %||% "", w, S$pt_pregunta)
  if (length(preg) > 2L) preg <- c(preg[1], .lam_dif_recortar(paste(preg[-1], collapse = " "), w, S$pt_pregunta)$texto)
  grupo <- .lam_tyc_envolver(paste0(fila$cruce_rotulo %||% fila$cruce, ": ", fila$grupo %||% ""), w, S$pt_grupo)
  if (length(grupo) > 2L) grupo <- c(grupo[1], .lam_dif_recortar(paste(grupo[-1], collapse = " "), w, S$pt_grupo)$texto)
  alto_txt <- length(preg) * S$pt_pregunta * 1.2 / 72 + length(grupo) * S$pt_grupo * 1.2 / 72 + 0.04
  list(pregunta = preg, grupo = grupo, alto = max(S$fila_min, alto_txt + 0.16))
}

#' Reparte las filas en láminas: cada lámina toma filas mientras quepan; el capítulo que sigue en otra repite su rótulo
#'
#' @param diferencias Capítulos de `.resumen_dif_diferencias`.
#' @param disponible Alto para filas en una lámina (in).
#' @return Lista de láminas; cada una es una lista de `list(titulo, filas, medidas)`.
#' @keywords internal
.lam_sintesis_paginar <- function(diferencias, disponible) {
  S <- .LAM_SINTESIS
  paginas <- list(); actual <- list(); usado <- 0
  cerrar <- function() { if (length(actual)) paginas[[length(paginas) + 1L]] <<- actual; actual <<- list(); usado <<- 0 }
  for (cp in diferencias) {
    bloque <- NULL
    for (f in cp$filas) {
      m <- .lam_sintesis_fila_medida(f)
      extra <- m$alto + if (is.null(bloque)) S$capitulo else 0
      if (usado + extra > disponible + 1e-9 && (length(actual) || !is.null(bloque))) {
        if (!is.null(bloque)) actual[[length(actual) + 1L]] <- bloque
        cerrar(); bloque <- NULL
        extra <- m$alto + S$capitulo
      }
      if (is.null(bloque)) bloque <- list(titulo = cp$titulo %||% "", filas = list(), medidas = list())
      bloque$filas[[length(bloque$filas) + 1L]] <- f
      bloque$medidas[[length(bloque$medidas) + 1L]] <- m
      usado <- usado + extra
    }
    if (!is.null(bloque)) actual[[length(actual) + 1L]] <- bloque
  }
  cerrar()
  paginas
}

#' Paginación pareja: el mismo número de láminas que la voraz, con el alto más chico que lo logra (sin una última casi vacía)
#' @keywords internal
.lam_sintesis_paginar_parejo <- function(diferencias, disponible) {
  base <- .lam_sintesis_paginar(diferencias, disponible)
  if (length(base) < 2L) return(base)
  lo <- disponible / length(base); hi <- disponible; mejor <- base
  for (i in seq_len(20L)) {
    mid <- (lo + hi) / 2; p <- .lam_sintesis_paginar(diferencias, mid)
    if (length(p) <= length(base)) { hi <- mid; mejor <- p } else lo <- mid
  }
  mejor
}

#' Leyenda de las barras (grupo y total) sobre la columna de barras, desde `y`
#' @keywords internal
.lam_sintesis_leyenda <- function(lz, X, y) {
  S <- .LAM_SINTESIS; x <- X$xb0; yc <- y + S$leyenda / 2; lado <- 0.14
  for (it in list(list(color = .std_color("azul"), texto = "Grupo", id = "grupo"),
                  list(color = .std_color("tarjeta_total"), texto = "Total de la pregunta", id = "total"))) {
    .lam_caja(lz, x, yc - lado / 2, lado, lado, it$color, borde = NA, nombre = paste0("resumen:leyenda:", it$id))
    w <- .lam_ancho_tinta(it$texto, S$pt_leyenda) + 0.04
    .lam_tyc_txt(lz, it$texto, x + lado + 0.08, yc, w, S$pt_leyenda, .std_color("texto_suave"), nombre = "resumen:leyenda:texto")
    x <- x + lado + 0.08 + w + 0.4
  }
  invisible(y + S$leyenda)
}

#' Dibuja los bloques de una lámina desde `y`
#' @keywords internal
.lam_sintesis_bloques <- function(lz, bloques, X, y) {
  S <- .LAM_SINTESIS; azul <- .std_color("azul"); gris <- .std_color("tarjeta_total"); suave <- .std_color("texto_suave")
  lh_p <- S$pt_pregunta * 1.2 / 72; lh_g <- S$pt_grupo * 1.2 / 72
  barra <- function(v, top, color, id, pt, color_txt, bold) {
    v <- if (is.finite(v)) max(0, min(100, v)) else 0
    w <- X$largo * v / 100
    if (w > 0.005) .lam_caja(lz, X$xb0, top, w, S$barra, color, borde = NA, nombre = paste0("resumen:barra:", id))
    .lam_tyc_txt(lz, .tarjetas_pct(v), X$xb0 + w + 0.07, top + S$barra / 2, S$w_cifra - 0.1, pt, color_txt, bold = bold,
                 nombre = paste0("resumen:cifra:", id))
  }
  for (b in bloques) {
    .lam_tyc_txt(lz, toupper(b$titulo), X$x0, y + S$capitulo / 2 + 0.03, X$x1 - X$x0, .std_pt("resumen_capitulo"), .std_color("coral"),
                 bold = TRUE, nombre = "resumen:capitulo")
    y <- y + S$capitulo
    for (j in seq_along(b$filas)) {
      f <- b$filas[[j]]; m <- b$medidas[[j]]
      .lam_caja(lz, X$x0, y + 0.02, X$x1 - X$x0, m$alto - 0.04, .std_color("tarjeta_fondo"), borde = NA, nombre = "resumen:franja")
      alto_txt <- length(m$pregunta) * lh_p + length(m$grupo) * lh_g + 0.04
      yt <- y + (m$alto - alto_txt) / 2
      for (k in seq_along(m$pregunta)) .lam_tyc_txt(lz, m$pregunta[k], X$x0 + 0.1, yt + (k - 0.5) * lh_p, S$w_txt - 0.1, S$pt_pregunta, azul,
                                                    nombre = "resumen:pregunta")
      yg <- yt + length(m$pregunta) * lh_p + 0.04
      for (k in seq_along(m$grupo)) .lam_tyc_txt(lz, m$grupo[k], X$x0 + 0.1, yg + (k - 0.5) * lh_g, S$w_txt - 0.1, S$pt_grupo, suave,
                                                 nombre = "resumen:grupo")
      yc <- y + m$alto / 2
      barra(f$p_grupo, yc - S$hueco / 2 - S$barra, azul, "grupo", S$pt_cifra, azul, TRUE)
      barra(f$p_total, yc + S$hueco / 2, gris, "total", S$pt_cifra - 1, suave, FALSE)
      y <- y + m$alto
    }
  }
  invisible(y)
}
