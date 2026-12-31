# =============================================================================
# lamina_miniatura_nativa.R — el gráfico que no cabe en su panel va achicado, en piezas nativas
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT en piezas nativas. Cuando el analista deja en una sola
# lámina ("Una sola lámina", `meta$una_lamina`) una composición cuyo gráfico no cabe en su panel con los mínimos del
# estándar, ese panel llevaba el ggplot convertido por `rvg`. Ahora el gráfico se dibuja con su lámina nativa de siempre
# en una lámina de paso, se toman sus piezas (todo menos título, pie y marcadores) y se copian al panel con una sola
# escala: posiciones, tamaños, letra, grosor de línea y márgenes de texto. La lámina de paso se borra.
#
# Si el gráfico no tiene lámina nativa, o sus piezas llevan imágenes (relaciones que no viajan), el panel sigue con su
# gráfico de respaldo.

#' Dibuja el gráfico `p` achicado en la caja (x, y, w, h) de la lámina actual, en piezas nativas
#'
#' @return El documento con el grupo `prosecnur:grafico:miniatura`, o `NULL` si no se puede (sigue el respaldo).
#' @keywords internal
.lam_miniatura_nativa <- function(doc, p, el, slide, titulo_de_var, x, y, w, h) {
  piezas <- .lam_miniatura_preparar(doc, p, el, slide, titulo_de_var, w, h)
  if (is.null(piezas)) return(NULL)
  .lam_miniatura_colocar(doc, piezas, x, y, w, h)
}

#' Las piezas del gráfico para una caja de `w` x `h` pulgadas, con la escala que le toca (`$escala`), o `NULL`
#' @keywords internal
.lam_miniatura_preparar <- function(doc, p, el, slide, titulo_de_var, w, h) {
  if (!inherits(doc, "rpptx") || is.null(p) || !isTRUE(tryCatch(.lam_compositor_aplica(p, slide), error = function(e) FALSE))) return(NULL)
  # La lámina de paso se dibuja con una zona de datos de la forma de la caja (ancho y alto en la misma proporción): así el
  # gráfico reparte su alto y su ancho como lo haría en esa caja. Se empieza por la escala más grande (la zona más chica)
  # y se agranda la zona mientras el gráfico no quepa en una lámina o monte sus cifras.
  g <- .std_geom; y0 <- .std_valor("ppt", "geometria", "zona_datos_y0"); y1 <- .std_valor("ppt", "geometria", "zona_datos_y1")
  ancho <- g("ancho") - g("margen_izq") - g("margen_der"); alto <- y1 - y0
  escalas <- unique(pmin(1, c(1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0)))
  piezas <- NULL
  for (e in escalas) {
    wz <- if (e > 0) min(ancho, max(4, w / e)) else ancho; hz <- if (e > 0) min(alto, max(1, h / e)) else alto
    dibujar <- function(ex = 0) {
      if (ex > 0) { op <- options(prosecnur.ancho_enunciado_extra_in = .std_enunciado_extra_in() + ex); on.exit(options(op), add = TRUE) }
      .lam_miniatura_con_zona(ancho - wz, alto - hz, .lam_miniatura_piezas(doc, p, el, slide, titulo_de_var))
    }
    piezas <- dibujar()
    falta <- if (is.null(piezas) || e == 0) 0 else .lam_miniatura_falta_palabra(piezas$xml)
    if (falta > 0) {   # la columna del enunciado toma de la barra lo que le falta a su palabra más larga
      otras <- dibujar(falta + 0.02)
      if (!is.null(otras)) { piezas <- otras; falta <- .lam_miniatura_falta_palabra(piezas$xml) }
    }
    if (!is.null(piezas) && (e == 0 || !(falta > 0 || .lam_miniatura_solapa(piezas$xml)))) break
  }
  if (is.null(piezas)) return(NULL)
  W <- piezas$caja[3] - piezas$caja[1]; H <- piezas$caja[4] - piezas$caja[2]
  if (W <= 0 || H <= 0) return(NULL)
  piezas$escala <- min(w * .EMU / W, h * .EMU / H, 1)
  piezas
}

#' Evalúa `expr` con la zona de datos acortada `der` a la derecha y `dy` desde arriba (pulgadas)
#' @keywords internal
.lam_miniatura_con_zona <- function(der, dy, expr) {
  viejo <- options(prosecnur.lam_reserva_derecha = getOption("prosecnur.lam_reserva_derecha", 0) + max(0, der),
                   prosecnur.lam_desplazo = getOption("prosecnur.lam_desplazo", 0) + max(0, dy))
  on.exit(options(viejo), add = TRUE)
  force(expr)
}

#' Las piezas del gráfico en su lámina nativa de siempre, dibujada en una lámina de paso que después se borra
#'
#' La lámina de paso no deja rastro: sus avisos no salen, no entra al registro de grosores del mazo
#' (`.lam_gf_registrar`) ni a las notas por lámina, y el cursor vuelve a la lámina actual.
#' @return Lista con `xml` (nodos de primer nivel, texto) y `caja` (l, t, r, b en EMU), o `NULL` (tampoco si el gráfico
#'   salió partido en más de una lámina).
#' @keywords internal
.lam_miniatura_piezas <- function(doc, p, el, slide, titulo_de_var) {
  actual <- doc$cursor; n0 <- length(doc)
  gf <- .LAM_GF$laminas; notas <- .lam_avisos_estado$notas; inicio <- .lam_avisos_estado$inicio
  on.exit({ .LAM_GF$laminas <- gf; .lam_avisos_estado$notas <- notas; .lam_avisos_estado$inicio <- inicio }, add = TRUE)
  op <- options(prosecnur.lam_leyenda_antetitulo = FALSE, prosecnur.letra_desplazo = .lam_miniatura_letra()); on.exit(options(op), add = TRUE)
  s <- slide; s$meta <- utils::modifyList(s$meta %||% list(), list(antetitulo = NULL))
  s$slots <- list(title = " ")
  # Lo que la lámina de paso agregue se borra siempre, también si falla a medio dibujar (el mazo de officer es compartido).
  on.exit({
    for (i in seq_len(max(0L, length(doc) - n0))) officer::remove_slide(doc, index = length(doc))
    if (n0 > 0L) officer::on_slide(doc, index = actual)   # al decidir si la primera lámina se parte, aún no hay ninguna
  }, add = TRUE)
  doc2 <- tryCatch(withCallingHandlers(
    .lam_slide_1_nativa(doc, p, s, " ", NULL, el, presets = NULL, layout = "Graficos2", master = "Office Theme",
                        antetitulo = NULL, base_auto = function(...) NULL, nota_de = function(...) NULL, sin_base = TRUE,
                        sin_pie = TRUE, titulo_de_var = titulo_de_var),
    message = function(m) if (startsWith(conditionMessage(m), .PULSO_AVISO_SELLO)) invokeRestart("muffleMessage")),
    error = function(e) NULL)
  if (is.null(doc2)) return(NULL)
  sl <- if (length(doc2) - n0 == 1L) doc2$slide$get_slide(length(doc2))$get()   # si la partió en varias, no sirve
  if (is.null(sl)) NULL else .lam_miniatura_extraer(sl)
}

#' La letra de un gráfico achicado: la leyenda de la escala baja al cuerpo de la leyenda de los demás gráficos
#'
#' Sola en su lámina, la escala lleva su leyenda a 14 pt (`leyenda_escala`). Aquí comparte lámina con otros gráficos y cada
#' rol va con el mismo cuerpo en todos los paneles.
#' @return El valor de `prosecnur.letra_desplazo` para la lámina de paso.
#' @keywords internal
.lam_miniatura_letra <- function() {
  previo <- getOption("prosecnur.letra_desplazo") %||% list()
  ppt <- previo$ppt %||% numeric(0)
  ppt[["leyenda_escala"]] <- .std_pt("leyenda") - .std_valor("ppt", "tipografia", "leyenda_escala")
  previo$ppt <- ppt
  previo
}

#' Los nodos de primer nivel que son el gráfico (sin título, pie, marcadores ni nota de diferencias, que la lámina
#' compuesta escribe al pie) y su caja en EMU
#' @keywords internal
.lam_miniatura_extraer <- function(sl) {
  hijos <- xml2::xml_find_all(sl, "/p:sld/p:cSld/p:spTree/*[not(self::p:nvGrpSpPr) and not(self::p:grpSpPr)]")
  nombre <- vapply(hijos, function(n) xml2::xml_attr(xml2::xml_find_first(n, ".//p:cNvPr"), "name") %||% "", "")
  ph <- vapply(hijos, function(n) length(xml2::xml_find_all(n, "./*/p:nvPr/p:ph")) > 0L, TRUE)
  fuera <- ph | nombre %in% c("prosecnur:titulo", "prosecnur:pie") | grepl("^prosecnur:(titulo|pie|base|folio|nota)", nombre)
  hijos <- hijos[!fuera]
  if (!length(hijos)) return(NULL)
  xml <- vapply(hijos, as.character, "")
  if (any(grepl("r:embed=|r:id=|r:link=", xml))) return(NULL)   # imágenes o enlaces: su relación no viaja a otra lámina
  cajas <- do.call(rbind, lapply(hijos, function(n) {
    xf <- xml2::xml_find_first(n, "./*/a:xfrm")
    if (inherits(xf, "xml_missing")) return(NULL)
    o <- xml2::xml_find_first(xf, "./a:off"); e <- xml2::xml_find_first(xf, "./a:ext")
    v <- as.numeric(c(xml2::xml_attr(o, "x"), xml2::xml_attr(o, "y"), xml2::xml_attr(e, "cx"), xml2::xml_attr(e, "cy")))
    if (anyNA(v)) NULL else c(v[1], v[2], v[1] + v[3], v[2] + v[4])
  }))
  if (is.null(cajas)) return(NULL)
  list(xml = xml, caja = c(min(cajas[, 1]), min(cajas[, 2]), max(cajas[, 3]), max(cajas[, 4])))
}

#' ¿Alguna cifra o rótulo corto de las piezas pisa a otro? Se mide la tinta (ancho del texto según su alineación), no la
#' caja, que en las piezas nativas es más ancha que su texto. Con la zona de datos muy baja, el gráfico aprieta sus filas
#' y las cifras de fuera de una fila caen sobre la de al lado: entonces la lámina de paso se rehace con más alto.
#' @keywords internal
.lam_miniatura_solapa <- function(xml) {
  doc <- xml2::read_xml(paste0('<r xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ',
                               'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ',
                               'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">', paste(xml, collapse = ""), '</r>'))
  sps <- xml2::xml_find_all(doc, "//p:sp[p:txBody]")
  cj <- do.call(rbind, lapply(sps, function(n) {
    t <- paste(xml2::xml_text(xml2::xml_find_all(n, ".//a:t")), collapse = "")
    if (!nzchar(trimws(t)) || nchar(t) >= 12) return(NULL)
    o <- xml2::xml_find_first(n, "./p:spPr/a:xfrm/a:off"); e <- xml2::xml_find_first(n, "./p:spPr/a:xfrm/a:ext")
    v <- as.numeric(c(xml2::xml_attr(o, "x"), xml2::xml_attr(o, "y"), xml2::xml_attr(e, "cx"), xml2::xml_attr(e, "cy"))) / .EMU
    sz <- as.numeric(xml2::xml_attr(xml2::xml_find_first(n, ".//a:rPr"), "sz")) / 100
    if (anyNA(v) || is.na(sz)) return(NULL)
    al <- xml2::xml_attr(xml2::xml_find_first(n, ".//a:pPr"), "algn") %||% "l"; if (is.na(al)) al <- "l"
    tinta <- .lam_ancho_tinta(t, sz, bold = TRUE)
    x0 <- switch(al, ctr = v[1] + (v[3] - tinta) / 2, r = v[1] + v[3] - tinta, v[1])
    yc <- v[2] + v[4] / 2; hh <- sz / 72 * 0.8
    data.frame(x0 = x0, x1 = x0 + tinta, y0 = yc - hh / 2, y1 = yc + hh / 2)
  }))
  if (is.null(cj) || nrow(cj) < 2L) return(FALSE)
  for (i in seq_len(nrow(cj) - 1L)) for (j in (i + 1L):nrow(cj)) {
    if (min(cj$x1[i], cj$x1[j]) - max(cj$x0[i], cj$x0[j]) > 0.01 && min(cj$y1[i], cj$y1[j]) - max(cj$y0[i], cj$y0[j]) > 0.01) return(TRUE)
  }
  FALSE
}

#' Lo que le falta a un cuadro de texto para su palabra más larga (in), o 0. Con la zona de datos muy angosta, el enunciado de
#' un bloque de públicos queda en una columna de menos de una pulgada y se parte a media palabra: entonces la lámina de paso se
#' rehace con esa columna más ancha.
#' @keywords internal
.lam_miniatura_falta_palabra <- function(xml) {
  doc <- xml2::read_xml(paste0('<r xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ',
                               'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ',
                               'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">', paste(xml, collapse = ""), '</r>'))
  num <- function(n, a) suppressWarnings(as.numeric(xml2::xml_attr(n, a)))
  falta <- vapply(xml2::xml_find_all(doc, "//p:sp[p:txBody/a:bodyPr[@wrap='square']]"), function(n) {
    t <- trimws(paste(xml2::xml_text(xml2::xml_find_all(n, ".//a:t")), collapse = " ")); if (!nzchar(t)) return(0)
    cuerpo <- xml2::xml_find_first(n, "./p:txBody/a:bodyPr"); letra <- xml2::xml_find_first(n, ".//a:rPr")
    util <- (num(xml2::xml_find_first(n, "./p:spPr/a:xfrm/a:ext"), "cx") - sum(num(cuerpo, "lIns"), num(cuerpo, "rIns"), na.rm = TRUE)) / .EMU
    sz <- num(letra, "sz") / 100
    if (!is.finite(util) || !is.finite(sz)) 0 else .lam_palabra_max(t, sz, identical(xml2::xml_attr(letra, "b"), "1")) - util
  }, 0)
  falta <- max(0, falta)
  if (falta > 0.02) falta else 0
}

#' Escala y traslada las piezas a la caja (pulgadas): una sola escala, centradas a lo ancho y arriba
#' @keywords internal
.lam_miniatura_colocar <- function(doc, piezas, x, y, w, h, escala = NULL) {
  caja <- piezas$caja; W <- caja[3] - caja[1]; H <- caja[4] - caja[2]
  if (W <= 0 || H <= 0) return(NULL)
  s <- min(escala %||% Inf, w * .EMU / W, h * .EMU / H, 1)
  x0 <- x * .EMU + (w * .EMU - W * s) / 2; y0 <- y * .EMU
  xml <- .lam_miniatura_transformar(paste(piezas$xml, collapse = ""), caja[1], caja[2], x0, y0, s)
  slide <- doc$slide$get_slide(doc$cursor)$get()
  ids <- suppressWarnings(as.integer(xml2::xml_attr(xml2::xml_find_all(slide, "//p:cNvPr"), "id")))
  xml <- .lam_miniatura_ids(xml, max(c(1L, ids), na.rm = TRUE) + 1L)
  l <- x0 / .EMU; t <- y0 / .EMU; ww <- W * s / .EMU; hh <- H * s / .EMU
  grupo <- paste0(
    '<p:grpSp xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ',
    'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ',
    'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main">',
    '<p:nvGrpSpPr><p:cNvPr id="1" name="prosecnur:grafico:miniatura"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr>',
    '<p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>',
    xml, '</p:grpSp>')
  officer::ph_with(doc, value = xml2::read_xml(grupo),
                   location = officer::ph_location(left = l, top = t, width = ww, height = hh, newlabel = "prosecnur:grafico:miniatura"))
}

#' Aplica la escala `s` con origen (bx, by) → (x0, y0) a posiciones, tamaños, letra, líneas y márgenes del XML
#' @keywords internal
.lam_miniatura_transformar <- function(xml, bx, by, x0, y0, s) {
  reemplazar <- function(xml, patron, f) {
    m <- gregexpr(patron, xml, perl = TRUE)
    regmatches(xml, m) <- list(vapply(regmatches(xml, m)[[1]], f, ""))
    xml
  }
  num <- function(v) as.numeric(regmatches(v, gregexpr("-?\\d+", v))[[1]])
  r <- function(v) format(round(v), scientific = FALSE, trim = TRUE)
  xml <- reemplazar(xml, '<a:(off|chOff) x="-?\\d+" y="-?\\d+"', function(t) {
    v <- num(t); etq <- if (grepl("chOff", t, fixed = TRUE)) "chOff" else "off"
    sprintf('<a:%s x="%s" y="%s"', etq, r(x0 + (v[1] - bx) * s), r(y0 + (v[2] - by) * s))
  })
  xml <- reemplazar(xml, '<a:(ext|chExt) cx="\\d+" cy="\\d+"', function(t) {
    v <- num(t); etq <- if (grepl("chExt", t, fixed = TRUE)) "chExt" else "ext"
    sprintf('<a:%s cx="%s" cy="%s"', etq, r(v[1] * s), r(v[2] * s))
  })
  xml <- reemplazar(xml, ' sz="\\d+"', function(t) sprintf(' sz="%s"', r(max(100, num(t) * s))))
  # Una tabla mide sus columnas y sus filas aparte de su marco: sin esto conservaba su tamaño y se montaba sobre lo vecino.
  xml <- reemplazar(xml, '<a:gridCol w="\\d+"', function(t) sprintf('<a:gridCol w="%s"', r(num(t) * s)))
  xml <- reemplazar(xml, '<a:tr h="\\d+"', function(t) sprintf('<a:tr h="%s"', r(num(t) * s)))
  xml <- reemplazar(xml, ' mar[LRTB]="\\d+"', function(t) sprintf(' %s="%s"', sub("^ (\\w+)=.*$", "\\1", t), r(num(t) * s)))
  xml <- reemplazar(xml, '<a:ln w="\\d+"', function(t) sprintf('<a:ln w="%s"', r(num(t) * s)))
  reemplazar(xml, ' (lIns|tIns|rIns|bIns)="\\d+"', function(t) {
    sprintf(' %s="%s"', sub("^ (\\w+)=.*$", "\\1", t), r(utils::tail(num(t), 1) * s))
  })
}

#' Numera de nuevo los `cNvPr` desde `desde`, para que no choquen con los de la lámina
#' @keywords internal
.lam_miniatura_ids <- function(xml, desde) {
  m <- gregexpr('<p:cNvPr id="\\d+"', xml, perl = TRUE)
  n <- length(regmatches(xml, m)[[1]])
  if (n) regmatches(xml, m) <- list(sprintf('<p:cNvPr id="%d"', desde + seq_len(n)))
  xml
}

#' Los paneles de respaldo de la lámina como miniaturas, con una sola escala para todos (la menor): así un mismo rol
#' (rótulo, cifra, leyenda) lleva el mismo cuerpo en los gráficos achicados de la lámina. El contexto lo fija
#' `.lam_composicion_mixta`.
#' @param graficos Lista de cajas de respaldo (`k`, `x`, `y`, `w`, `h`).
#' @return Lista con `doc` y `hechos` (lógico por caja: si fue miniatura).
#' @keywords internal
.lam_miniaturas_de_paneles <- function(doc, graficos) {
  ctx <- getOption("prosecnur.lam_miniatura_ctx")
  hechos <- rep(FALSE, length(graficos))
  if (is.null(ctx) || !length(graficos)) return(list(doc = doc, hechos = hechos))
  piezas <- lapply(graficos, function(g) {
    if (g$k > length(ctx$rendered)) return(NULL)
    # La pregunta que ya escribe el panel (o el título de la lámina, con un solo gráfico) la escala no la repite.
    op <- options(prosecnur.lam_panel_titulo = c(g$pregunta, if (length(ctx$rendered) == 1L) ctx$titulo)); on.exit(options(op), add = TRUE)
    tryCatch(.lam_miniatura_preparar(doc, ctx$rendered[[g$k]], ctx$els[[g$k]], ctx$slide, ctx$titulo_de_var, g$w, g$h),
             error = function(e) NULL)
  })
  listas <- !vapply(piezas, is.null, TRUE)
  if (!any(listas)) return(list(doc = doc, hechos = hechos))
  escala <- min(vapply(piezas[listas], `[[`, 0, "escala"))
  for (i in which(listas)) {
    g <- graficos[[i]]
    d <- tryCatch(.lam_miniatura_colocar(doc, piezas[[i]], g$x, g$y, g$w, g$h, escala = escala), error = function(e) NULL)
    if (!is.null(d)) { doc <- d; hechos[i] <- TRUE }
  }
  list(doc = doc, hechos = hechos)
}
