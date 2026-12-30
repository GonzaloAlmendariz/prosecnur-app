#' Título de las propiedades del archivo PPT.
#'
#' El título que guarda el archivo (Archivo, Información) viene de la plantilla
#' y no del informe: una plantilla que nació de otro estudio lo pasa a todos los
#' informes. Aquí queda el de la portada o, sin portada, vacío.
#'
#' @param doc objeto `rpptx`.
#' @param plan lista de láminas del informe.
#' @return `doc` con el título del informe.
#' @keywords internal
.ppt_titular_archivo <- function(doc, plan) {
  portadas <- Filter(function(s) identical(s$.slide_type, "title_slide"), plan)
  titulo <- if (length(portadas)) paste(as.character(unlist(portadas[[1]]$title)), collapse = " ") else ""
  officer::set_doc_properties(doc, title = trimws(gsub("\\s+", " ", titulo)))
}
