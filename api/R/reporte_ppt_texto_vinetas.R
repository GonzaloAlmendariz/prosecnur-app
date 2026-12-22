# Viñetas reales en la lámina de texto (`p_slide_texto`).
#
# El constructor convierte cada viñeta en una línea que empieza con "• " y el
# render la escribía como texto: sin sangría francesa (la segunda línea arranca
# bajo la viñeta), sin aire entre párrafos y a todo el ancho de la lámina, con
# líneas de unos 150 caracteres. Medido en las conclusiones de dos informes
# (evaluación v6, 22-12). Aquí el cuerpo se escribe igual que antes y luego cada
# párrafo que empieza con "• " pasa a viñeta de PowerPoint (`a:buChar`) con
# sangría francesa, y todos los párrafos del cuerpo ganan aire después. Con
# viñetas el cuerpo va a 18 pt y su caja baja hasta 1.2 cm del borde. El texto
# termina un poco antes del borde derecho del logo de la plantilla, a 1.35 cm
# del borde de la lámina: Gonzalo, 22-12, pidió que el ancho del texto llegue
# hasta donde termina el logo PULSO PUCP (las maquetas de 22 y 26 cm dejaban
# vacío a la derecha).

#' Escribe el cuerpo de la lámina de texto y le da viñetas reales
#' @keywords internal
.ppt_texto_cuerpo <- function(doc, valor, spec, ph_with, cuerpo_pt = 14, titulo = NULL) {
  doc <- ph_with(doc, valor, spec)
  doc <- .ppt_texto_vinetas_reales(doc, cuerpo_pt = cuerpo_pt)
  # Conclusiones y recomendaciones no siempre se titulan así ("Lo que dicen los actores", Acreditación p86): también se
  # justifica toda lámina de texto que es solo una lista de viñetas.
  if (.ppt_texto_es_cierre(titulo) || .ppt_texto_solo_vinetas(doc)) doc <- .ppt_texto_justificar(doc)
  doc
}

#' ¿Es una lámina de conclusiones o de recomendaciones? Por su título.
#' @keywords internal
.ppt_texto_es_cierre <- function(titulo) {
  t <- as.character(titulo %||% "")[1]
  !is.na(t) && grepl("conclusi[oó]n|recomendaci[oó]n", t, ignore.case = TRUE)
}

#' ¿El cuerpo de la lámina actual es solo una lista de viñetas (ya convertidas en `a:buChar`)?
#' @keywords internal
.ppt_texto_solo_vinetas <- function(doc) {
  if (is.null(doc) || !length(doc)) return(FALSE)
  slide <- doc$slide$get_slide(doc$cursor)$get()
  ns <- xml2::xml_ns(slide)
  ps <- xml2::xml_find_all(slide, "//p:sp[substring(p:nvSpPr/p:cNvPr/@name, string-length(p:nvSpPr/p:cNvPr/@name) - 4) = ':text']//a:p", ns)
  llenos <- ps[nzchar(trimws(xml2::xml_text(ps)))]
  length(llenos) > 0L && all(vapply(llenos, function(p) !inherits(xml2::xml_find_first(p, "./a:pPr/a:buChar", ns), "xml_missing"), TRUE))
}

#' Regla de la casa (Gonzalo, 22-12): conclusiones y recomendaciones van con el texto justificado.
#' @keywords internal
.ppt_texto_justificar <- function(doc) {
  if (is.null(doc) || !length(doc)) return(doc)
  slide <- doc$slide$get_slide(doc$cursor)$get()
  ns <- xml2::xml_ns(slide)
  for (ppr in xml2::xml_find_all(slide, "//p:sp[substring(p:nvSpPr/p:cNvPr/@name, string-length(p:nvSpPr/p:cNvPr/@name) - 4) = ':text']//a:p/a:pPr", ns)) {
    xml2::xml_set_attr(ppr, "algn", "just")
  }
  doc
}

#' Convierte en viñeta real cada párrafo de la lámina actual que empieza con "• "
#' @keywords internal
.ppt_texto_vinetas_reales <- function(doc, cuerpo_pt = 14,
                                      sangria_in = 0.30, aire_factor = 0.9,
                                      margen_der_cm = 1.35, vineta_pt = 18) {
  if (is.null(doc) || !length(doc)) return(doc)
  slide <- doc$slide$get_slide(doc$cursor)$get()
  ns <- xml2::xml_ns(slide)
  ps <- xml2::xml_find_all(slide, "//p:sp//a:p", ns)
  if (!length(ps)) return(doc)
  es_vineta <- vapply(ps, function(p) {
    t <- xml2::xml_find_first(p, ".//a:t", ns)
    !inherits(t, "xml_missing") && startsWith(xml2::xml_text(t), "\u2022 ")
  }, logical(1))
  if (!any(es_vineta)) return(doc)

  emu <- as.integer(round(sangria_in * 914400))
  # Columna y letra de lectura solo si el bloque cabe hasta 1.2 cm del borde
  # inferior; si no, sigue a todo el ancho con la letra del preset.
  pt <- max(cuerpo_pt, vineta_pt)
  cuerpo_sp <- xml2::xml_parent(xml2::xml_parent(ps[[which(es_vineta)[1]]]))
  off <- xml2::xml_find_first(cuerpo_sp, "./p:spPr/a:xfrm/a:off", ns)
  x0_cm <- if (inherits(off, "xml_missing")) 1.28 else as.numeric(xml2::xml_attr(off, "x")) / 914400 * 2.54
  ancho_lamina_in <- tryCatch(officer::slide_size(doc)$width, error = function(e) 13.333)
  columna_cm <- ancho_lamina_in * 2.54 - margen_der_cm - x0_cm
  textos <- vapply(xml2::xml_find_all(xml2::xml_parent(ps[[which(es_vineta)[1]]]), "./a:p", ns), xml2::xml_text, "")
  # Ancho medio de un carácter de Arial: media eme (0.0176 cm por punto).
  caben <- floor((columna_cm - sangria_in * 2.54) / (pt * 0.0176))
  alto_cm <- sum(ceiling(pmax(1, nchar(textos)) / caben)) * pt * 1.2 / 72 * 2.54 +
    (length(textos) - 1) * pt * aire_factor / 72 * 2.54
  y0_cm <- if (inherits(off, "xml_missing")) 3.73 else as.numeric(xml2::xml_attr(off, "y")) / 914400 * 2.54
  alto_lamina_in <- tryCatch(officer::slide_size(doc)$height, error = function(e) 7.5)
  # La columna de lectura es para la lámina que es solo una lista (conclusiones). Con texto corrido o una base al lado de
  # las viñetas, todo sigue a todo el ancho con la letra del preset.
  solo_vinetas <- all(startsWith(textos[nzchar(trimws(textos))], "\u2022 "))
  if (!solo_vinetas || y0_cm + alto_cm > alto_lamina_in * 2.54 - 1.2) {
    pt <- cuerpo_pt
    columna_cm <- Inf
  }
  aire <- as.integer(round(max(4, pt * aire_factor) * 100))
  # Solo el cuerpo que trae viñetas: el título y los demás cuadros no se tocan.
  cuerpo <- xml2::xml_parent(ps[[which(es_vineta)[1]]])
  for (r in xml2::xml_find_all(cuerpo, ".//a:rPr", ns)) {
    xml2::xml_set_attr(r, "sz", as.character(as.integer(round(pt * 100))))
  }
  ext <- xml2::xml_find_first(xml2::xml_parent(cuerpo), "./p:spPr/a:xfrm/a:ext", ns)
  if (!inherits(ext, "xml_missing")) {
    cx <- as.numeric(xml2::xml_attr(ext, "cx"))
    if (is.finite(columna_cm)) xml2::xml_set_attr(ext, "cx", as.character(as.integer(round(columna_cm / 2.54 * 914400))))
    # La caja llega hasta donde puede llegar la tinta, para que el texto no se salga de ella.
    cy <- as.numeric(xml2::xml_attr(ext, "cy"))
    cy_max <- (alto_lamina_in * 2.54 - 1.2 - y0_cm) / 2.54 * 914400
    if (is.finite(cy_max) && cy_max > cy) xml2::xml_set_attr(ext, "cy", as.character(as.integer(round(cy_max))))
  }
  for (p in xml2::xml_find_all(cuerpo, "./a:p", ns)) {
    ppr <- xml2::xml_find_first(p, "./a:pPr", ns)
    if (inherits(ppr, "xml_missing")) {
      xml2::xml_add_child(p, "a:pPr", .where = 0)
      ppr <- xml2::xml_find_first(p, "./a:pPr", ns)
    }
    for (viejo in xml2::xml_find_all(ppr, "./a:spcAft|./a:buNone|./a:buChar|./a:buFont|./a:buAutoNum", ns)) {
      xml2::xml_remove(viejo)
    }
    # El orden del esquema de a:pPr es lnSpc, spcBef, spcAft, bu*: spcAft va
    # después de lo que ya haya de interlineado y antes de las viñetas.
    previos <- xml2::xml_find_all(ppr, "./a:lnSpc|./a:spcBef", ns)
    if (length(previos)) {
      xml2::xml_add_sibling(previos[[length(previos)]], "a:spcAft", .where = "after")
    } else {
      xml2::xml_add_child(ppr, "a:spcAft", .where = 0)
    }
    aft <- xml2::xml_find_first(ppr, "./a:spcAft", ns)
    xml2::xml_add_child(aft, "a:spcPts", val = as.character(aire))

    t <- xml2::xml_find_first(p, ".//a:t", ns)
    if (inherits(t, "xml_missing") || !startsWith(xml2::xml_text(t), "\u2022 ")) next
    xml2::xml_text(t) <- sub("^\u2022 ", "", xml2::xml_text(t))
    xml2::xml_set_attr(ppr, "marL", as.character(emu))
    xml2::xml_set_attr(ppr, "indent", as.character(-emu))
    xml2::xml_add_sibling(aft, "a:buFont", typeface = "Arial", .where = "after")
    fuente <- xml2::xml_find_first(ppr, "./a:buFont", ns)
    xml2::xml_add_sibling(fuente, "a:buChar", char = "\u2022", .where = "after")
  }
  doc
}
