# Regla de la casa sobre el texto de cierre: conclusiones y recomendaciones van con el texto justificado (Gonzalo, 22-12;
# ADR 0164). El motor la aplica en `reporte_ppt_texto_vinetas.R`; aquí se comprueba sobre el archivo ya escrito, que es
# donde una plantilla o un camino nuevo la puede perder.

#' Párrafos de una lámina de cierre que no van justificados
#'
#' Cuenta como cierre la lámina cuyo título dice conclusiones o recomendaciones y la que solo lista viñetas en su cuerpo,
#' que es el mismo criterio con el que el motor justifica.
#'
#' @param xml XML de la lámina, como texto.
#' @return Número de párrafos con texto que no llevan `algn="just"`; 0 si la lámina no es de cierre.
#' @keywords internal
.verif_cierre_sin_justificar <- function(xml) {
  if (!grepl(":text\"", xml, fixed = TRUE)) return(0L)
  doc <- tryCatch(xml2::read_xml(xml), error = function(e) NULL)
  if (is.null(doc)) return(0L)
  ns <- c(p = "http://schemas.openxmlformats.org/presentationml/2006/main",
          a = "http://schemas.openxmlformats.org/drawingml/2006/main")
  de <- function(sufijo) sprintf(
    "//p:sp[substring(p:nvSpPr/p:cNvPr/@name, string-length(p:nvSpPr/p:cNvPr/@name) - %d) = '%s']",
    nchar(sufijo) - 1L, sufijo)
  ps <- xml2::xml_find_all(doc, paste0(de(":text"), "//a:p"), ns)
  ps <- ps[nzchar(trimws(xml2::xml_text(ps)))]
  if (!length(ps)) return(0L)
  titulo <- paste(xml2::xml_text(xml2::xml_find_all(doc, paste(de(":title"), "|", de("Titulo lamina")), ns)), collapse = " ")
  tiene <- function(p, ruta) !inherits(xml2::xml_find_first(p, ruta, ns), "xml_missing")
  solo_vinetas <- all(vapply(ps, tiene, TRUE, "./a:pPr/a:buChar"))
  if (!.ppt_texto_es_cierre(titulo) && !solo_vinetas) return(0L)
  sum(!vapply(ps, tiene, TRUE, "./a:pPr[@algn='just']"))
}
