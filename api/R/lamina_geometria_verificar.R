# =============================================================================
# lamina_geometria_verificar.R — verificador de geometría de un mazo PPT ya escrito
# =============================================================================
#
# Lección de la auditoría de desbordes de Gráficos (docs/qa/catalogo-desbordes-graficos-2026-12-19.md): los choques
# no se veían porque el catálogo del recetario tiene rótulos cortos y tres públicos, y nadie medía la lámina escrita.
# Este verificador lee el .pptx que sale del motor y mide lo que de verdad ocupa cada texto (su tinta: líneas partidas
# por palabras sobre Arial, como `.lam_partir_tinta`), no el cuadro que lo contiene: un título de tres líneas en un
# cuadro de 0.5 in ocupa sus tres líneas. Reglas, cada una con su código:
#
#   fuera              una forma o la tinta de un texto sale de la lámina.
#   texto_sobre_texto  la tinta de dos textos se pisa.
#   texto_sobre_forma  la tinta de un texto cae en parte sobre una forma rellena (barra, filete, caja): un texto que va
#                      dentro de su segmento queda entero dentro, uno que choca queda a medias.
#   texto_duplicado    el mismo texto escrito dos veces en el mismo lugar: no se ve, pero el PPT editable lo repite.
#                      Un halo (copias en blanco alrededor del rótulo de color, como en los mapas) no cuenta.
#
# Las imágenes (gráficos de respaldo) sólo se miden por su borde: lo que pasa dentro de la imagen no se ve en el XML.
# Lo usa el gate permanente `test-graficos-geometria-extrema.R` sobre el catálogo con datos al extremo.

.LAM_GEOM_TOL <- 0.04          # in: solape mínimo, en cada eje, para que cuente como choque
.LAM_GEOM_INTERLINEA <- 1.15   # alto de línea de Arial con interlineado 100 %, en múltiplos del cuerpo

#' Formas de una lámina con su rectángulo, en pulgadas
#' @param slide Nodo XML de la lámina (`p:sld`).
#' @return data.frame `nombre`, `tipo` (texto, forma, imagen, tabla), `x`, `y`, `w`, `h`, `relleno` (obstáculo),
#'   `visible`, `texto`, `pt`,
#'   `bold`, `align`, `anclaje`, `ajuste`.
#' @keywords internal
.lam_geom_formas <- function(slide) {
  ns <- xml2::xml_ns(slide)
  nodos <- xml2::xml_find_all(slide, ".//p:spTree//*[self::p:sp or self::p:pic or self::p:graphicFrame]", ns)
  emu <- function(n, xp, at) { v <- xml2::xml_attr(xml2::xml_find_first(n, xp, ns), at); as.numeric(v) / 914400 }
  filas <- lapply(nodos, function(n) {
    tag <- xml2::xml_name(n)
    xf <- if (identical(tag, "graphicFrame")) "./p:xfrm" else "./p:spPr/a:xfrm"
    x <- emu(n, paste0(xf, "/a:off"), "x"); y <- emu(n, paste0(xf, "/a:off"), "y")
    w <- emu(n, paste0(xf, "/a:ext"), "cx"); h <- emu(n, paste0(xf, "/a:ext"), "cy")
    if (anyNA(c(x, y, w, h)) || w <= 0 || h <= 0) return(NULL)   # forma degenerada: no se dibuja (recortes de rvg)
    nombre <- xml2::xml_attr(xml2::xml_find_first(n, ".//p:cNvPr", ns), "name") %||% ""
    parrafos <- xml2::xml_find_all(n, "./p:txBody/a:p", ns)
    texto <- paste(vapply(parrafos, function(p) {
      partes <- xml2::xml_find_all(p, "./a:r/a:t | ./a:br", ns)
      paste(vapply(partes, function(q) if (identical(xml2::xml_name(q), "br")) "\n" else xml2::xml_text(q), ""), collapse = "")
    }, ""), collapse = "\n")
    rpr <- xml2::xml_find_first(n, "./p:txBody//a:rPr", ns)
    pt <- as.numeric(xml2::xml_attr(rpr, "sz")) / 100
    bold <- identical(xml2::xml_attr(rpr, "b"), "1")
    color <- toupper(xml2::xml_attr(xml2::xml_find_first(rpr, "./a:solidFill/a:srgbClr", ns), "val") %||% "")
    body <- xml2::xml_find_first(n, "./p:txBody/a:bodyPr", ns)
    algn <- xml2::xml_attr(xml2::xml_find_first(n, "./p:txBody/a:p/a:pPr", ns), "algn")
    geom <- xml2::xml_attr(xml2::xml_find_first(n, "./p:spPr/a:prstGeom", ns), "prst")
    # Obstáculo: barra, segmento, filete o caja rectangular angosta del motor nativo. Quedan fuera las porciones de torta
    # (su rectángulo es el del círculo), la pista clara detrás de una barra (su cifra va sobre ella), los paneles grandes (un cuadrante destacado es zona, no obstáculo) y las formas
    # de los gráficos editables de respaldo (rvg: tx1, pg2, rc3), cuyo fondo y rejilla van bajo sus textos a propósito.
    relleno <- identical(tag, "sp") && !is.na(xml2::xml_find_first(n, "./p:spPr/a:solidFill", ns)) &&
      geom %in% c("rect", "roundRect") && min(w, h) <= 1 && !grepl("^(tx|pg|rc|pt|ln|pl)[0-9]+$", nombre) && !grepl(":pista$", nombre)
    # Visible: con relleno o con línea. Los recortes invisibles de rvg traen coordenadas absurdas y no se dibujan.
    visible <- !identical(tag, "sp") || !is.na(xml2::xml_find_first(n, "./p:spPr/a:solidFill | ./p:spPr/a:ln/a:solidFill", ns)) || nzchar(trimws(texto))
    tipo <- switch(tag, pic = "imagen", graphicFrame = "tabla", if (nzchar(trimws(texto)) && !is.na(pt)) "texto" else "forma")
    data.frame(nombre = nombre, tipo = tipo, x = x, y = y, w = w, h = h, relleno = relleno, visible = visible, texto = texto, color = if (is.na(color)) "" else color,
               pt = if (is.na(pt)) NA_real_ else pt, bold = bold, align = if (is.na(algn)) "l" else algn,
               anclaje = xml2::xml_attr(body, "anchor") %||% "t", ajuste = xml2::xml_attr(body, "wrap") %||% "square",
               stringsAsFactors = FALSE)
  })
  filas <- Filter(Negate(is.null), filas)
  if (!length(filas)) return(data.frame(nombre = character(0), tipo = character(0), x = numeric(0), y = numeric(0), w = numeric(0),
                                        h = numeric(0), relleno = logical(0), visible = logical(0), texto = character(0), color = character(0), pt = numeric(0), bold = logical(0),
                                        align = character(0), anclaje = character(0), ajuste = character(0)))
  do.call(rbind, filas)
}

#' Rectángulo de tinta de un texto: las líneas que compone y su ancho mayor, ubicados según alineación y anclaje
#' @param f Una fila de `.lam_geom_formas` de tipo texto.
#' @return Vector `x`, `y`, `w`, `h` en pulgadas.
#' @keywords internal
.lam_geom_tinta <- function(f) {
  lineas <- if (identical(f$ajuste, "none")) strsplit(f$texto, "\n", fixed = TRUE)[[1]] else
    unlist(lapply(strsplit(f$texto, "\n", fixed = TRUE)[[1]], function(p) if (nzchar(trimws(p))) strsplit(.lam_partir_tinta(p, f$w + 0.02, f$pt, f$bold), "\n", fixed = TRUE)[[1]] else ""))
  if (!length(lineas)) lineas <- ""
  ancho <- max(.lam_ancho_tinta(lineas, f$pt, f$bold), 0)
  alto <- length(lineas) * f$pt * .LAM_GEOM_INTERLINEA / 72
  x <- switch(f$align, ctr = f$x + (f$w - ancho) / 2, r = f$x + f$w - 0.1 - ancho, f$x + 0.1)
  y <- switch(f$anclaje, ctr = f$y + (f$h - alto) / 2, b = f$y + f$h - 0.05 - alto, f$y + 0.05)
  c(x = x, y = y, w = ancho, h = alto)
}

.lam_geom_solape <- function(a, b) {
  c(x = min(a[["x"]] + a[["w"]], b[["x"]] + b[["w"]]) - max(a[["x"]], b[["x"]]),
    y = min(a[["y"]] + a[["h"]], b[["y"]] + b[["h"]]) - max(a[["y"]], b[["y"]]))
}

.lam_geom_dentro <- function(a, b, tol = 0.02) {
  a[["x"]] >= b[["x"]] - tol && a[["y"]] >= b[["y"]] - tol &&
    a[["x"]] + a[["w"]] <= b[["x"]] + b[["w"]] + tol && a[["y"]] + a[["h"]] <= b[["y"]] + b[["h"]] + tol
}

#' Choques de geometría de una lámina
#' @param formas Salida de `.lam_geom_formas`. @param ancho,alto Tamaño de la lámina en pulgadas.
#' @return data.frame `regla`, `a`, `b`, `detalle` (vacío si la lámina está limpia).
#' @keywords internal
.lam_geom_choques <- function(formas, ancho, alto, tol = .LAM_GEOM_TOL) {
  out <- list()
  anotar <- function(regla, a, b, detalle) out[[length(out) + 1L]] <<- data.frame(regla = regla, a = a, b = b, detalle = detalle, stringsAsFactors = FALSE)
  etiqueta <- function(i) { t <- gsub("\\s+", " ", formas$texto[i]); sprintf("%s \"%s\"", formas$nombre[i], substr(t, 1, 40)) }
  rect <- lapply(seq_len(nrow(formas)), function(i) if (formas$tipo[i] == "texto") .lam_geom_tinta(formas[i, ]) else
    c(x = formas$x[i], y = formas$y[i], w = formas$w[i], h = formas$h[i]))
  for (i in seq_len(nrow(formas))) {
    r <- rect[[i]]
    if (!formas$visible[i]) next
    if (r[["x"]] < -tol || r[["y"]] < -tol || r[["x"]] + r[["w"]] > ancho + tol || r[["y"]] + r[["h"]] > alto + tol)
      anotar("fuera", etiqueta(i), "", sprintf("x %.2f a %.2f, y %.2f a %.2f in", r[["x"]], r[["x"]] + r[["w"]], r[["y"]], r[["y"]] + r[["h"]]))
  }
  tx <- which(formas$tipo == "texto"); rel <- which(formas$tipo == "forma" & formas$relleno)
  for (k in seq_along(tx)) {
    i <- tx[k]
    for (j in tx[seq_along(tx) > k]) {
      s <- .lam_geom_solape(rect[[i]], rect[[j]])
      # Halo: el mismo rótulo repetido en blanco alrededor del de color (rótulos de lugar del mapa) es un recurso, no un choque.
      mismo <- identical(formas$texto[i], formas$texto[j])
      if (mismo && "FFFFFF" %in% formas$color[c(i, j)] && abs(rect[[i]][["x"]] - rect[[j]][["x"]]) < 0.05 &&
          abs(rect[[i]][["y"]] - rect[[j]][["y"]]) < 0.05) next   # copia del halo, corrida unas centésimas
      if (mismo && s[["x"]] >= 0.9 * rect[[i]][["w"]] && s[["y"]] >= 0.9 * rect[[i]][["h"]]) {
        anotar("texto_duplicado", etiqueta(i), etiqueta(j), "mismo texto en el mismo lugar"); next
      }
      if (s[["x"]] > tol && s[["y"]] > tol) anotar("texto_sobre_texto", etiqueta(i), etiqueta(j), sprintf("se pisan %.2f x %.2f in", s[["x"]], s[["y"]]))
    }
    for (j in rel) {
      s <- .lam_geom_solape(rect[[i]], rect[[j]])
      if (s[["x"]] > tol && s[["y"]] > tol && !.lam_geom_dentro(rect[[i]], rect[[j]]))
        anotar("texto_sobre_forma", etiqueta(i), formas$nombre[j], sprintf("tapa %.2f x %.2f in", s[["x"]], s[["y"]]))
    }
  }
  if (!length(out)) return(data.frame(regla = character(0), a = character(0), b = character(0), detalle = character(0)))
  do.call(rbind, out)
}

#' Verifica la geometría de todas las láminas de un .pptx
#' @param path Ruta del .pptx.
#' @return data.frame `lamina`, `titulo`, `regla`, `a`, `b`, `detalle`; vacío si ninguna lámina choca.
#' @keywords internal
.lam_verificar_geometria <- function(path) {
  dir <- tempfile("geom_"); on.exit(unlink(dir, recursive = TRUE), add = TRUE)
  utils::unzip(path, exdir = dir)
  pres <- xml2::read_xml(file.path(dir, "ppt", "presentation.xml"))
  sz <- xml2::xml_find_first(pres, ".//p:sldSz", xml2::xml_ns(pres))
  ancho <- as.numeric(xml2::xml_attr(sz, "cx")) / 914400; alto <- as.numeric(xml2::xml_attr(sz, "cy")) / 914400
  archivos <- list.files(file.path(dir, "ppt", "slides"), pattern = "^slide[0-9]+\\.xml$")
  archivos <- archivos[order(as.integer(gsub("\\D", "", archivos)))]
  res <- lapply(seq_along(archivos), function(k) {
    formas <- .lam_geom_formas(xml2::read_xml(file.path(dir, "ppt", "slides", archivos[k])))
    ch <- .lam_geom_choques(formas, ancho, alto)
    if (!nrow(ch)) return(NULL)
    tit <- formas$texto[formas$nombre == "Titulo lamina"][1]
    if (is.na(tit) && any(formas$tipo == "texto")) {   # diseños de la ruta ggplot: el título es el texto de mayor cuerpo
      tx <- formas[formas$tipo == "texto", ]; tit <- tx$texto[which.max(tx$pt)]
    }
    cbind(data.frame(lamina = k, titulo = if (is.na(tit)) "" else gsub("\\s+", " ", tit), stringsAsFactors = FALSE), ch)
  })
  res <- Filter(Negate(is.null), res)
  if (!length(res)) return(data.frame(lamina = integer(0), titulo = character(0), regla = character(0), a = character(0), b = character(0), detalle = character(0)))
  do.call(rbind, res)
}
