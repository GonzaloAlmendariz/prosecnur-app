# =============================================================================
# lamina_resumen_diferencias.R — la lámina nativa del resumen de diferencias por capítulo (especificación 2026-11-04, §1)
# =============================================================================
#
# Decisión G3 (2026-12-19): la lámina es la síntesis final del informe. Una fila por diferencia marcada en el informe,
# grupo frente al total, agrupadas por capítulo, con la barra del grupo en azul marino y la del total en gris, cada una con
# su cifra; sin triángulos ni naranja. Al pie, la regla con la que se formó y la base. El dibujo de las filas vive en
# `lamina_resumen_diferencias_barras.R`; el modelo de las filas, en `graficos_resumen_diferencias_filas.R`.
#
# Aquí siguen las piezas que comparten la lámina de hallazgos (lamina_hallazgos.R, lamina_hallazgos_resumen.R) y las
# tarjetas en línea: el tono de cada marca, el triángulo, la pastilla, la leyenda de los triángulos y el pie. La síntesis
# ya no las usa (salvo el pie, sin leyenda).
#
# Se engancha sin crecer `reporte_plan_ppt.R`: `.lam_compositor_aplica()` y `.lam_slide_1_nativa()` (lamina_compositor.R)
# desvían aquí la espec `resumen_diferencias` (y `hallazgos`) con `.lam_dif_slide_1()`.

#' ¿La espec es de una de las láminas de diferencias (resumen o hallazgos)?
#' @keywords internal
.lam_dif_es <- function(p) {
  espec <- if (inherits(p, "ggplot")) attr(p, "pulso_espec") else NULL
  is.list(espec) && as.character(espec$tipo %||% "")[1] %in% c("resumen_diferencias", "hallazgos")
}

#' Tono de una marca: relleno, borde, texto y triángulo según la dirección y el nivel
#' @keywords internal
.lam_dif_tono <- function(dir, fragil) {
  abajo <- identical(dir, "down"); fr <- isTRUE(fragil)
  if (!fr && !abajo) return(list(fill = .std_color("azul"), borde = .std_color("azul"), texto = "#FFFFFF", linea = .std_color("azul"), punteado = FALSE))
  if (!fr && abajo) return(list(fill = .std_color("naranja_bottom_two_box"), borde = .std_color("naranja_bottom_two_box"), texto = "#FFFFFF",
                                linea = .std_color("naranja_bottom_two_box_texto"), punteado = FALSE))
  if (fr && !abajo) return(list(fill = .std_color("tarjeta_fondo_95"), borde = .std_color("tarjeta_borde_95"), texto = .std_color("tarjeta_borde_95"),
                                linea = .std_color("tarjeta_borde_95"), punteado = TRUE))
  list(fill = .std_color("fondo_destacado"), borde = .std_color("naranja_bottom_two_box"), texto = .std_color("naranja_bottom_two_box_texto"),
       linea = .std_color("naranja_bottom_two_box"), punteado = TRUE)
}

#' Triángulo de dirección, lleno (99%) o hueco (95%)
#' @keywords internal
.lam_dif_triangulo <- function(lz, x, yc, dir, color, lleno = TRUE, alto = 0.085, nombre = NULL) {
  ancho <- alto * 1.15
  .lam_forma_borde(lz, x, yc - alto / 2, ancho, alto, fill = if (isTRUE(lleno)) color else NULL, borde = color, borde_pt = 1,
                   geom = "triangle", voltear = identical(dir, "down"),
                   nombre = nombre %||% if (identical(dir, "down")) "diferencia:menor" else "diferencia:mayor")
  invisible(ancho)
}

#' Puntos de diferencia con signo tipográfico («+23», «−14»)
#' @keywords internal
.lam_dif_puntos <- function(valor) paste0(ifelse(valor >= 0, "+", "−"), floor(abs(round(valor, 6)) + 0.5))

#' Pastilla de una celda con diferencia: los puntos y el triángulo, centrados en `cx`
#' @keywords internal
.lam_dif_pastilla <- function(lz, cx, yc, w, h, valor, dir, fragil, pt = 9.5) {
  tn <- .lam_dif_tono(dir, fragil)
  .lam_forma_borde(lz, cx - w / 2, yc - h / 2, w, h, fill = tn$fill, borde = tn$borde, borde_pt = if (tn$punteado) 1 else 0.75,
                   punteado = tn$punteado, geom = "roundRect", radio = 0.035,
                   nombre = paste0("resumen:celda:", if (isTRUE(fragil)) "95" else "99"))
  txt <- .lam_dif_puntos(valor)
  wt <- .lam_ancho_tinta(txt, pt, TRUE); at <- 0.085 * 1.15; sep <- 0.05
  xi <- cx - (wt + sep + at) / 2
  .lam_tyc_txt(lz, txt, xi, yc, wt + 0.04, pt, tn$texto, bold = TRUE, nombre = "resumen:celda:puntos")
  .lam_dif_triangulo(lz, xi + wt + sep, yc, dir, tn$texto, lleno = !isTRUE(fragil))
}

#' Leyenda de los triángulos: mayor, menor, 99% y 95% de confianza, en una línea desde `x`
#' @return Ancho usado (in).
#' @keywords internal
.lam_dif_leyenda <- function(lz, x, yc, regla = NULL, pt = 9, con_fragiles = TRUE) {
  suave <- .std_color("texto_suave"); azul <- .std_color("azul"); nar <- .std_color("naranja_bottom_two_box")
  conf <- if (is.null(regla)) "95%" else .tarjetas_confianza(regla)
  x0 <- x; a <- 0.085 * 1.15
  item <- function(dibujar, texto) {
    w_icono <- dibujar(x)
    .lam_tyc_txt(lz, texto, x + w_icono + 0.07, yc, .lam_ancho_tinta(texto, pt) + 0.04, pt, suave, nombre = "leyenda:texto")
    x <<- x + w_icono + 0.07 + .lam_ancho_tinta(texto, pt) + 0.42
  }
  item(function(xx) .lam_dif_triangulo(lz, xx, yc, "up", azul, nombre = "leyenda:mayor"), "Mayor que el resto")
  item(function(xx) .lam_dif_triangulo(lz, xx, yc, "down", nar, nombre = "leyenda:menor"), "Menor que el resto")
  item(function(xx) { .lam_dif_triangulo(lz, xx, yc, "up", azul, nombre = "leyenda:99"); .lam_dif_triangulo(lz, xx + a + 0.03, yc, "down", azul, nombre = "leyenda:99"); 2 * a + 0.03 },
       "99% de confianza")
  # Una lámina sin ninguna diferencia frágil no ofrece ese nivel en su leyenda (Gonzalo, 2026-11-25).
  if (isTRUE(con_fragiles)) item(function(xx) { .lam_dif_triangulo(lz, xx, yc, "up", azul, lleno = FALSE, nombre = "leyenda:95"); .lam_dif_triangulo(lz, xx + a + 0.03, yc, "down", azul, lleno = FALSE, nombre = "leyenda:95"); 2 * a + 0.03 },
       paste(conf, "de confianza"))
  x - x0
}

#' Alto de la nota al pie (o 0 sin nota), con la misma medida que `.lam_nota_sig_dibujar`
#' @keywords internal
.lam_dif_alto_nota <- function(nota) if (is.null(nota) || !nzchar(nota)) 0 else .lam_nota_sig_alto(nota)

#' Parte de abajo de la lámina: leyenda, nota fija y la base con el folio. Devuelve el documento y el límite de contenido
#' @keywords internal
.lam_dif_pie <- function(doc, espec, base, folio, leyenda = TRUE, con_fragiles = TRUE) {
  alto_nota <- .lam_dif_alto_nota(espec$nota)
  y_ley <- .std_valor("ppt", "geometria", "base_y") - alto_nota - 0.2
  if (isTRUE(leyenda)) {
    lz <- .lam_lienzo()
    .lam_dif_leyenda(lz, .std_geom("margen_izq"), y_ley, espec$regla, con_fragiles = con_fragiles)
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:leyenda_diferencias")
  }
  if (alto_nota > 0) doc <- .lam_nota_sig_dibujar(doc, espec$nota)
  .lam_pie(doc, base, folio)
}

#' Límite inferior del contenido: sobre la leyenda y la nota
#' @keywords internal
.lam_dif_limite <- function(espec) .std_valor("ppt", "geometria", "base_y") - .lam_dif_alto_nota(espec$nota) - 0.2 - 0.2

#' Recorta un texto a un ancho con «…» (corte por palabra); devuelve el texto y si se recortó
#' @keywords internal
.lam_dif_recortar <- function(s, w, pt, bold = FALSE) {
  if (.lam_ancho_tinta(s, pt, bold) <= w) return(list(texto = s, recortado = FALSE))
  pal <- strsplit(s, "\\s+")[[1]]
  while (length(pal) > 1L && .lam_ancho_tinta(paste0(paste(pal, collapse = " "), "…"), pt, bold) > w) pal <- pal[-length(pal)]
  list(texto = paste0(paste(pal, collapse = " "), "…"), recortado = TRUE)
}

#' Base de la lámina: la declarada o «Base: N público»
#' @keywords internal
.lam_dif_base <- function(slide, espec, sin_base = FALSE) {
  if (isTRUE(sin_base)) return(NULL)
  b <- (slide$slots %||% list())$base
  b <- if (inherits(b, "ppt_element_text")) b$text else if (is.character(b)) b else NULL
  b <- .dif_chr1(b)
  b %||% sprintf("Base: %s %s.", format(espec$n %||% 0, big.mark = ","), espec$publico %||% "casos")
}

#' La rama `slide_1` de las láminas de diferencias (enganche de `.lam_slide_1_nativa`)
#' @keywords internal
.lam_dif_slide_1 <- function(doc, p, slide, titulo, antetitulo, layout, master, por_lamina = function(doc) doc, sin_base = FALSE) {
  espec <- attr(p, "pulso_espec")
  texto <- function(x) if (is.null(x) || !length(x) || is.na(x[1]) || !nzchar(trimws(as.character(x)[1]))) NULL else trimws(as.character(x)[1])
  f <- if (identical(espec$tipo, "hallazgos")) .lam_laminas_hallazgos else .lam_laminas_resumen_diferencias
  f(doc, espec, titulo = texto(titulo) %||% "", ante = texto(antetitulo), base = .lam_dif_base(slide, espec, sin_base),
    folio = length(doc) + 1L, layout = layout, master = master, por_lamina = por_lamina)$doc
}

# ---- la síntesis -----------------------------------------------------------------------------------------------------

#' Aviso cuando el informe no tiene ninguna diferencia marcada: la lámina no se dibuja (G3)
#' @keywords internal
.LAM_RESUMEN_VACIO <- "Ninguna pregunta del informe muestra diferencias entre grupos con la regla del informe."

#' Láminas del resumen de diferencias: una fila por diferencia marcada, en una o varias láminas con el mismo título
#'
#' Decisión G3 (2026-12-19): el dibujo vive en `lamina_resumen_diferencias_barras.R`. Sin ninguna diferencia marcada no se
#' agrega lámina: se avisa (`partes = 0`).
#' @return Lista con `doc` y `partes` (láminas agregadas).
#' @keywords internal
.lam_laminas_resumen_diferencias <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, layout = "Graficos2",
                                             master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  aviso <- function(...) .dif_aviso("Resumen de diferencias", ...)
  difs <- espec$diferencias %||% list()
  if (!.resumen_dif_n(difs)) {
    aviso("ninguna pregunta del informe muestra diferencias entre grupos con la regla del informe; la lámina no se dibuja.")
    return(list(doc = doc, partes = 0L))
  }
  X <- .lam_sintesis_x()
  y0 <- .lam_titulo_fin(titulo) + 0.12
  y_filas <- y0 + .LAM_SINTESIS$leyenda + 0.05
  limite <- .std_valor("ppt", "geometria", "base_y") - .lam_dif_alto_nota(espec$nota) - 0.15   # sobre la regla al pie
  paginas <- .lam_sintesis_paginar_parejo(difs, limite - y_filas)
  for (q in seq_along(paginas)) {
    doc <- officer::add_slide(doc, layout = layout, master = master)
    doc <- .lam_titulo(doc, titulo, ante = ante, avisar = q == 1L)
    lz <- .lam_lienzo()
    .lam_sintesis_leyenda(lz, X, y0)
    .lam_sintesis_bloques(lz, paginas[[q]], X, y_filas)
    doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:resumen_diferencias")
    doc <- .lam_dif_pie(doc, espec, base, if (is.null(folio)) NULL else folio + q - 1L, leyenda = FALSE)
    doc <- por_lamina(doc)
  }
  list(doc = doc, partes = length(paginas))
}
