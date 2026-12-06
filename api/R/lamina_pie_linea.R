# =============================================================================
# lamina_pie_linea.R — la línea del pie como propiedad del formato (fase 2b)
# =============================================================================
#
# Dos claves opcionales de `presets$base` (checklist-graficos-acnur-lamina-a-lamina-2026-12-02.md, ítem 18):
#
#   pie_linea        "si" o "no"
#   pie_linea_color  color de la línea en hexadecimal ("#D5D9DF"); sin él, el filete del estándar
#
# Sin clave cada plantilla sale como hoy: la plantilla Pulso no lleva línea y la ACNUR lleva la de su master.
#
# - Plantilla Pulso (láminas nativas): con "si" se dibuja una línea sobre la base y el folio en cada lámina de contenido,
#   es decir, en cada lámina que tiene el grupo del pie (`prosecnur:pie`, `.lam_pie`). Portada, secciones e índice no
#   lo tienen y quedan sin línea.
# - Plantilla de cliente (ACNUR): la línea y el logo de UNHCR viven en el master. Con "no" las láminas de contenido
#   llevan `showMasterSp="0"`, que oculta las piezas del master sin tocar la plantilla (decisión de Gonzalo del
#   2026-12-03). El color no se aplica: la línea es de la plantilla y cambiarla exigiría quitar también el logo.
#
# `reporte_ppt_plan` está congelado: llama a `.lam_pie_linea_cierre` al cerrar el mazo, en la misma línea que aplica las
# notas del orador.

.LAM_PIE_LINEA_LAYOUTS_IDENTIDAD <- c("Title Slide", "Section Header", "Indice", "Contraportada",
                                      "General Objective", "Objetivos_Secciones")

#' Línea del pie que pide el formato
#'
#' @param presets Presets del formato (JSON plano o construidos).
#' @return `list(linea, color)`: `linea` es TRUE, FALSE o NA (sin clave o con un valor desconocido); `color` es el hex
#'   sin "#" o NULL.
#' @keywords internal
.graficos_formato_pie <- function(presets = list()) {
  v <- tolower(.graficos_formato_base_clave(presets, "pie_linea"))
  linea <- if (v %in% c("si", "sí", "true")) TRUE else if (v %in% c("no", "false")) FALSE else NA
  color <- toupper(sub("^#", "", .graficos_formato_base_clave(presets, "pie_linea_color")))
  list(linea = linea, color = if (grepl("^[0-9A-F]{6}$", color)) color else NULL)
}

#' Nombre del layout de cada lámina del documento
#' @keywords internal
.lam_pie_linea_layouts <- function(doc) {
  meta <- doc$slideLayouts$get_metadata()
  por_archivo <- stats::setNames(as.character(meta$name), basename(as.character(meta$filename)))
  vapply(seq_len(length(doc)), function(k) {
    f <- basename(doc$slide$get_slide(k)$layout_name())
    unname(por_archivo[f] %||% "")
  }, character(1))
}

#' Altura (pulgadas) donde va la línea: sobre el pie, sin pisar una base que sube (`.lam_pie_caja`)
#' @keywords internal
.lam_pie_linea_y <- function(x) {
  y <- .std_geom("contenido_y1") + (.std_comp("pie", "base_y") - .std_geom("contenido_y1")) / 2
  ns <- xml2::xml_ns(x)
  base <- xml2::xml_find_first(x, ".//p:sp[p:nvSpPr/p:cNvPr[@name='Base lamina']]/p:spPr/a:xfrm/a:off", ns)
  if (!inherits(base, "xml_missing")) {
    y_base <- as.numeric(xml2::xml_attr(base, "y")) / 914400
    if (is.finite(y_base)) y <- min(y, y_base - 0.04)
  }
  y
}

#' Agrega la línea del pie (un conector) al árbol de formas de una lámina
#' @keywords internal
.lam_pie_linea_dibujar <- function(x, color) {
  ns <- xml2::xml_ns(x)
  arbol <- xml2::xml_find_first(x, "//p:cSld/p:spTree", ns)
  ids <- suppressWarnings(as.integer(xml2::xml_attr(xml2::xml_find_all(x, "//p:cNvPr", ns), "id")))
  id <- max(c(0L, ids), na.rm = TRUE) + 1L
  emu <- function(pulgadas) format(round(pulgadas * 914400), scientific = FALSE, trim = TRUE)
  x0 <- .std_geom("margen_izq")
  ancho <- .std_valor("ppt", "geometria", "ancho") - .std_valor("ppt", "geometria", "margen_der") - x0
  nodo <- xml2::read_xml(sprintf(paste0(
    '<p:cxnSp xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" ',
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">',
    '<p:nvCxnSpPr><p:cNvPr id="%d" name="Linea pie"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr>',
    '<p:spPr><a:xfrm><a:off x="%s" y="%s"/><a:ext cx="%s" cy="0"/></a:xfrm><a:prstGeom prst="line"><a:avLst/></a:prstGeom>',
    '<a:ln w="9525"><a:solidFill><a:srgbClr val="%s"/></a:solidFill></a:ln></p:spPr></p:cxnSp>'),
    id, emu(x0), emu(.lam_pie_linea_y(x)), emu(ancho), color))
  xml2::xml_add_child(arbol, nodo)
  invisible(x)
}

#' Aplica la línea del pie del formato a todo el mazo (al cerrar `reporte_ppt_plan`)
#'
#' @param doc Documento `officer`.
#' @param presets Presets del informe.
#' @param template_pptx,template_id Plantilla del mazo: decide si la línea es del código o del master.
#' @return `doc`.
#' @keywords internal
.lam_pie_linea_cierre <- function(doc, presets, template_pptx = NA_character_, template_id = NULL) {
  if (!inherits(doc, "rpptx") || !length(doc)) return(doc)
  pie <- .graficos_formato_pie(presets)
  if (is.na(pie$linea)) return(doc)
  cliente <- isTRUE(.lam_plantilla_de_cliente(template_pptx, template_id))
  if (cliente) {
    if (isTRUE(pie$linea)) return(doc)   # la línea del master ya está
    layouts <- .lam_pie_linea_layouts(doc)
    for (k in which(!layouts %in% .LAM_PIE_LINEA_LAYOUTS_IDENTIDAD)) {
      xml2::xml_set_attr(doc$slide$get_slide(k)$get(), "showMasterSp", "0")
    }
    return(doc)
  }
  if (!isTRUE(pie$linea)) return(doc)   # la plantilla Pulso no trae línea que quitar
  color <- pie$color %||% toupper(sub("^#", "", .std_color("filete")))
  for (k in seq_len(length(doc))) {
    x <- doc$slide$get_slide(k)$get()
    tiene_pie <- !inherits(xml2::xml_find_first(x, ".//p:grpSp[p:nvGrpSpPr/p:cNvPr[@name='prosecnur:pie']]",
                                                xml2::xml_ns(x)), "xml_missing")
    if (tiene_pie) .lam_pie_linea_dibujar(x, color)
  }
  doc
}
