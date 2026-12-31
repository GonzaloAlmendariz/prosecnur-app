# Tres públicos sintéticos con la misma escala de seis afirmaciones y una Sí/No: para probar en la ruta real las láminas
# con texto al lado, con la pregunta de título y por públicos. Datos inventados, sin azar.

.tp_txt <- c("Las autoridades informan a tiempo las decisiones", "Los procesos administrativos son ágiles", "Los requisitos para trámites académicos son claros",
             "La Unidad escucha las sugerencias de su comunidad", "Los espacios de estudio son suficientes", "La biblioteca cuenta con el material que necesito")

.tp_fuente <- function() {
  base <- function(n, corre) {
    d <- as.data.frame(lapply(seq_along(.tp_txt), function(k) {
      corte <- floor(n * cumsum(c(.05, .17, .43, .31) + c(0, .01, -.02, .01) * ((k + corre) %% 3)))
      ifelse(seq_len(n) <= corte[1], "1", ifelse(seq_len(n) <= corte[2], "2", ifelse(seq_len(n) <= corte[3], "3", ifelse(seq_len(n) <= corte[4], "4", "9"))))
    }), stringsAsFactors = FALSE)
    names(d) <- paste0("g", seq_along(.tp_txt)); d$sn <- ifelse(seq_len(n) <= n * .6, "1", "2"); d
  }
  inst <- .ola2_instrumento(
    data.frame(name = c(paste0("g", seq_along(.tp_txt)), "sn"), type = c(rep("select_one lk", length(.tp_txt)), "select_one sn"),
               list_name = c(rep("lk", length(.tp_txt)), "sn"), label = c(paste0(.tp_txt, "."), "¿Conoce la misión de la Facultad?"), stringsAsFactors = FALSE),
    data.frame(list_name = c(rep("lk", 5), "sn", "sn"), name = c("1", "2", "3", "4", "9", "1", "2"),
               label = c("Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo", "SIN INF", "Sí", "No"), stringsAsFactors = FALSE))
  list(data = list(docentes = base(80, 0), estudiantes = base(170, 1), egresados = base(120, 2)),
       inst = list(docentes = inst, estudiantes = inst, egresados = inst))
}

#' Escala de las afirmaciones `k` por públicos, con su Top Two Box
.tp_escala <- function(k, publicos = c("docentes", "estudiantes", "egresados"), ...) {
  p_barras_multiapiladas(modo = "var_cruce", vars = stats::setNames(lapply(k, function(i) paste0(publicos, "$g", i)), .tp_txt[k]),
                         top2box = TRUE, top2box_labels = c("De acuerdo", "Totalmente de acuerdo"), overrides = list(...))
}
#' Afirmaciones `k` de un público, una barra por afirmación
.tp_afirmaciones <- function(k, publico = "estudiantes", ...) {
  p_barras_multiapiladas(modo = "var", vars = paste0(publico, "$g", k), top2box = TRUE, top2box_labels = c("De acuerdo", "Totalmente de acuerdo"), overrides = list(...))
}

#' Formas y textos de cada lámina del mazo que produce la ruta real
.tp_mazo <- function(slides, presets = .ola2_presets(), fx = .tp_fuente()) {
  pth <- tempfile("tp-", fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = fx$data, instrumento = fx$inst, presets = presets, plan = p_plan(slides = slides),
                                                     path_ppt = pth, mensajes_progreso = FALSE)))
  laminas <- lapply(seq_len(length(officer::read_pptx(pth))), function(k) {
    x <- xml2::read_xml(unzip(pth, sprintf("ppt/slides/slide%d.xml", k), exdir = tempfile()))
    list(xml = x, formas = .lam_geom_formas(x), textos = xml2::xml_text(xml2::xml_find_all(x, ".//a:t")))
  })
  attr(laminas, "archivo") <- pth
  laminas
}

#' Colores (hex) de la letra de las formas con ese nombre
.tp_color <- function(lamina, nombre) {
  r <- xml2::xml_find_all(lamina$xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]//a:rPr/a:solidFill/a:srgbClr", nombre))
  unique(toupper(xml2::xml_attr(r, "val")))
}
