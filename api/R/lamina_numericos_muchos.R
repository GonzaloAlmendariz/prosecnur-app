# Promedios, cajas, rangos y pesas con muchos grupos: filas en vez de columnas y, si no alcanza, otra lámina.
#
# Con más de doce grupos, o con nombres que no cabían bajo su columna, la lámina caía entera al gráfico de ggplot: coma
# decimal, rótulos encimados y otra letra. El orden es el de la casa para las láminas que no son de escala: primero más
# ancho (el promedio pasa de columnas a filas, con el nombre del grupo a la izquierda) y al final otra lámina, con el
# mismo eje en todas.

#' Láminas en que se reparte un gráfico de números: una especificación por lámina, o `NULL` si no cabe ni repartido
#' @keywords internal
.lam_numericos_laminas <- function(espec) {
  if (isTRUE(.lam_numericos_cabe(espec))) return(list(espec))
  k <- .lam_numericos_k(espec); if (is.null(k) || k < 1L) return(NULL)
  if (identical(espec$tipo, "numerico")) espec$forma <- "filas"
  if (identical(espec$tipo, "media_rango")) espec$dominio <- c(min(espec$inf), max(espec$sup))
  cabe <- function(e) if (identical(e$forma, "filas")) .lam_numerico_filas_cabe(e) else isTRUE(.lam_numericos_cabe(e))
  for (n in seq_len(min(.std_comp("numericos_muchos", "laminas_max"), k))) {
    partes <- unname(lapply(split(seq_len(k), .lam_reparto_parejo(k, n)), function(i) .lam_numericos_corte(espec, i, filas = ceiling(k / n))))
    if (all(vapply(partes, cabe, TRUE))) return(partes)
    if (!espec$tipo %in% c("media_rango", "pesas")) next
    juntas <- lapply(partes, function(e) { e$denso <- TRUE; e })   # las filas se juntan antes de pasar a otra lámina
    if (!any(vapply(juntas, function(e) is.null(.lam_numericos_denso(e)), TRUE))) return(juntas)
  }
  NULL
}

#' Parte de cada fila al repartir `k` filas en `n` láminas parejas (las primeras llevan la fila de más)
#' @keywords internal
.lam_reparto_parejo <- function(k, n) rep(seq_len(n), times = k %/% n + (seq_len(n) <= k %% n))

#' Cuántas filas tiene un gráfico de números que se puede repartir, o `NULL` si no se reparte
#' @keywords internal
.lam_numericos_k <- function(espec) switch(espec$tipo,
  numerico = if (all(is.finite(espec$valores)) && all(espec$valores >= 0)) length(espec$valores),
  boxplot = if (is.null(espec$cortes_chip)) NROW(espec$grupos),
  media_rango = length(espec$media),
  pesas = if (is.null(.lam_pesas_tabla_plan(espec))) length(espec$rotulos))

#' Las filas `i` de un gráfico de números, con el eje del gráfico entero
#'
#' `todo` guarda los nombres, las cifras y los casos de todas las filas, y las filas de la lámina más llena: con ellos se
#' miden las columnas y la letra, para que el eje empiece y termine en el mismo sitio en cada lámina.
#' @keywords internal
.lam_numericos_corte <- function(espec, i, filas = length(i)) {
  campos <- switch(espec$tipo, numerico = c("valores", "cifras", "rotulos", "n"), boxplot = "atipicos", media_rango = c("media", "cifras", "inf", "sup", "n", "rotulos"),
                   pesas = c("rotulos", "a", "b", "cifras_a", "cifras_b", "textos_diferencia", "n_fila"))
  k <- .lam_numericos_k(espec)
  if (identical(espec$tipo, "numerico")) espec$tope <- espec$tope %||% max(espec$valores)
  espec$todo <- if (identical(espec$tipo, "boxplot")) list(rotulo = espec$grupos$rotulo) else espec[c("rotulos", "cifras", "n", "n_fila")]
  espec$todo$filas <- filas
  for (cc in campos) if (length(espec[[cc]]) == k) espec[[cc]] <- espec[[cc]][i]
  if (identical(espec$tipo, "boxplot")) espec$grupos <- espec$grupos[i, , drop = FALSE]
  # Un separador va después de la fila que cierra su bloque: queda en la lámina que la lleva, salvo que sea la última.
  if (length(espec$separadores)) { s <- match(espec$separadores, i); espec$separadores <- s[!is.na(s) & s < length(i)] }
  espec
}

#' Filas juntas de media y rango o de pesas: columna de nombres más ancha, letra normal y los casos junto al nombre
#' @return `rotulos`, `w` (columna, in), `pt` y `alto` del nombre, o `NULL` si las filas quedan bajo su mínimo.
#' @keywords internal
.lam_numericos_denso <- function(espec) {
  C <- function(v) .std_comp("numericos_muchos", v); g <- .std_geom
  rango <- identical(espec$tipo, "media_rango"); k <- length(espec$rotulos)
  if (k < 1L || (!rango && !is.null(.lam_pesas_tabla_plan(espec)))) return(NULL)
  nombres <- function(e) {
    n <- if (rango) e$n else e$n_fila
    if (any(is.finite(n))) ifelse(is.finite(n), sprintf("%s (n\u00a0=\u00a0%s)", e$rotulos, format(round(n), big.mark = ",", trim = TRUE)), e$rotulos) else as.character(e$rotulos)
  }
  rot <- nombres(espec); todos <- nombres(espec$todo %||% espec)
  fila <- (g("contenido_y1") - g("zona_datos_y0") - if (rango) 1.0 else 1.35) / (espec$todo$filas %||% k)
  if (fila < C("fila_min")) return(NULL)
  # Las líneas y puntos empiezan en el inicio común de los gráficos si los nombres caben ahí (lamina_inicio.R).
  comun <- if (!rango) .lam_inicio_pasos()[1] - g("margen_izq") - 0.2
  for (tope in c(comun, C("columna_densa"))) for (pt in C("rotulo_pt")) {
    w <- min(tope, max(1.6, .lam_ancho_tinta(todos, pt) + 0.3)); alto <- vapply(rot, .lam_alto_txt, 0, w = w, size = pt, USE.NAMES = FALSE)
    if (all(vapply(todos, .lam_alto_txt, 0, w = w, size = pt) - 0.1 <= fila * 0.96) && all(.lam_lineas_tinta(todos, w, pt) <= 2L)) return(list(rotulos = rot, w = w, pt = pt, alto = alto))
  }
  NULL
}

#' Geometría del promedio en filas: nombre del grupo, barra desde cero, cifra y casos
#' @return Lista de medidas, o `NULL` si alguna fila queda bajo su mínimo.
#' @keywords internal
.lam_numerico_filas_geom <- function(espec, unidad_n = "respuestas") {
  C <- function(v) .std_comp("numericos_muchos", v); g <- .std_geom
  k <- espec$todo$filas %||% length(espec$valores); ml <- g("margen_izq"); fin <- g("ancho") - g("margen_der")
  y0 <- g("zona_datos_y0") + C("sobre_filas"); fila <- min(C("fila_max"), (g("contenido_y1") - y0) / max(1L, k))
  if (k < 1L || fila < C("fila_min")) return(NULL)
  todo <- espec$todo %||% espec; w_cifra <- max(.lam_ancho_tinta(todo$cifras, 14, TRUE)) + 0.3
  en_casos <- function(n) ifelse(is.finite(n), sprintf("%s %s", format(round(n), big.mark = ",", trim = TRUE), unidad_n), "")
  casos <- en_casos(espec$n); ct <- en_casos(todo$n); w_casos <- if (any(nzchar(ct))) max(.lam_ancho_tinta(ct, 11)) + 0.3 else 0
  for (pt in C("rotulo_pt")) for (frac in C("columna")) {
    w <- min((fin - ml) * frac, max(1, .lam_ancho_tinta(todo$rotulos, pt) + 0.3))
    if (all(vapply(todo$rotulos, .lam_alto_txt, 0, w = w, size = pt) - 0.1 <= fila * 0.96)) {
      xb <- .lam_inicio_eje(ml + w + 0.1, fin - w_casos - w_cifra, rotulos = todo$rotulos, pt = pt); w <- xb - ml - 0.1
      return(list(ml = ml, w = w, pt = pt, xb = xb, wb = fin - w_casos - w_cifra - xb, w_cifra = w_cifra, w_casos = w_casos, fin = fin, casos = casos,
                  y0 = y0, fila = fila, g = min(C("barra_max"), fila * C("barra_frac"))))
    }
  }
  NULL
}

#' ¿Cabe el promedio en filas?
#' @keywords internal
.lam_numerico_filas_cabe <- function(espec) {
  G <- .lam_numerico_filas_geom(espec)
  !is.null(G) && G$wb >= .std_comp("numericos_muchos", "barra_larga_min")
}

#' Lámina de un promedio por grupo en filas
#' @keywords internal
.lam_laminas_numerico_filas <- function(doc, espec, titulo, ante = NULL, base = NULL, folio = NULL, sub = NULL, unidad_n = "respuestas",
                                        encabezado = NULL, layout = "Graficos2", master = "Office Theme", por_lamina = function(doc) doc) {
  force(folio)
  G <- .lam_numerico_filas_geom(espec, unidad_n); azul <- .std_color("azul"); suave <- .std_color("texto_suave"); tope <- max(espec$tope %||% max(espec$valores), 1e-9)
  doc <- officer::add_slide(doc, layout = layout, master = master)
  doc <- .lam_titulo(doc, titulo, ante = ante, sub = sub)
  lz <- .lam_lienzo()
  if (!is.null(encabezado) && nzchar(encabezado)) .lam_txt(lz, encabezado, G$xb - 0.1, G$y0 - 0.32, 5, 0.26, 11, suave, bold = TRUE, nombre = "numerico:encabezado")
  for (i in seq_along(espec$valores)) {
    yc <- G$y0 + (i - 0.5) * G$fila; h <- .lam_alto_txt(espec$rotulos[i], G$w, G$pt); l <- G$wb * espec$valores[i] / tope
    .lam_txt(lz, espec$rotulos[i], G$ml, yc - h / 2, G$w, h, G$pt, azul, align = "right", nombre = "numerico:rotulo")
    if (l > 0) .lam_caja(lz, G$xb, yc - G$g / 2, l, G$g, azul, nombre = "numerico:columna")
    .lam_txt(lz, espec$cifras[i], G$xb + l, yc - 0.16, G$w_cifra, 0.32, 14, azul, bold = TRUE, nombre = "numerico:cifra")
    if (nzchar(G$casos[i])) .lam_txt(lz, G$casos[i], G$fin - G$w_casos, yc - 0.14, G$w_casos, 0.28, 11, suave, align = "right", nombre = "numerico:casos")
  }
  doc <- .lam_agrupar(doc, lz, nombre = "prosecnur:grafico:numerico")
  doc <- .lam_pie(doc, base, folio)
  list(doc = por_lamina(doc), partes = 1L)
}
