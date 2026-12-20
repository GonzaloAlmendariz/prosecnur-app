# =============================================================================
# lamina_nativas_contar.R — cuántas piezas de cada lámina no son nativas de PowerPoint
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT salen con piezas nativas (barras, textos, líneas y formas
# que se editan en PowerPoint), sin el gráfico de respaldo. El respaldo llega al .pptx de dos maneras:
#
#   rvg      el ggplot convertido en formas sueltas por `rvg::dml` (nombres tx1, rc2, pl3, pg4, ln5, pt6): se ve
#            vectorial, pero sus barras y rótulos no son las piezas del motor y no se editan como tales.
#   imagen   una imagen (`p:pic`) que no es un logo ni un ícono del motor.
#
# Lo usa el gate `test-graficos-nativos-extremo.R` sobre el catálogo con datos al extremo (helper-catalogo-extremo.R).

.LAM_RVG_NOMBRE <- "^(tx|pg|rc|pt|ln|pl|cl)[0-9]+$"

#' Piezas no nativas por lámina de un .pptx ya escrito
#' @param path Ruta del .pptx.
#' @return data.frame `lamina`, `titulo`, `rvg` (formas de un gráfico de respaldo), `imagenes` (imágenes que no son
#'   logos ni íconos), con una fila por lámina que tiene alguna.
#' @keywords internal
.lam_contar_no_nativas <- function(path) {
  dir <- tempfile("nativas_"); on.exit(unlink(dir, recursive = TRUE), add = TRUE)
  utils::unzip(path, exdir = dir)
  archivos <- list.files(file.path(dir, "ppt", "slides"), pattern = "^slide[0-9]+\\.xml$")
  archivos <- archivos[order(as.integer(gsub("\\D", "", archivos)))]
  filas <- lapply(seq_along(archivos), function(k) {
    x <- xml2::read_xml(file.path(dir, "ppt", "slides", archivos[k])); ns <- xml2::xml_ns(x)
    nombres_sp <- xml2::xml_attr(xml2::xml_find_all(x, ".//p:sp/p:nvSpPr/p:cNvPr", ns), "name")
    nombres_pic <- xml2::xml_attr(xml2::xml_find_all(x, ".//p:pic/p:nvPicPr/p:cNvPr", ns), "name")
    rvg <- sum(grepl(.LAM_RVG_NOMBRE, nombres_sp))
    imagenes <- sum(!grepl("logo|icono|ilustracion|qr|fondo", nombres_pic, ignore.case = TRUE))
    if (!rvg && !imagenes) return(NULL)
    titulo <- .lam_contar_titulo(x, ns)
    data.frame(lamina = k, titulo = titulo, rvg = rvg, imagenes = imagenes, stringsAsFactors = FALSE)
  })
  filas <- Filter(Negate(is.null), filas)
  if (!length(filas)) return(data.frame(lamina = integer(0), titulo = character(0), rvg = integer(0), imagenes = integer(0)))
  do.call(rbind, filas)
}

#' Título de una lámina para el informe del conteo: el del motor nativo o, si no hay, el texto de mayor cuerpo
#' @keywords internal
.lam_contar_titulo <- function(x, ns) {
  sp <- xml2::xml_find_first(x, ".//p:sp[p:nvSpPr/p:cNvPr[@name='Titulo lamina']]", ns)
  if (!inherits(sp, "xml_missing")) return(gsub("\\s+", " ", trimws(paste(xml2::xml_text(xml2::xml_find_all(sp, ".//a:t", ns)), collapse = ""))))
  formas <- .lam_geom_formas(x)
  tx <- formas[formas$tipo == "texto" & !grepl(.LAM_RVG_NOMBRE, formas$nombre), , drop = FALSE]
  if (!nrow(tx)) return("")
  gsub("\\s+", " ", tx$texto[which.max(tx$pt)])
}
