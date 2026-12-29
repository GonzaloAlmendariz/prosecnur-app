source("setup-load-all.R")

# S7 (Gonzalo, 2026-11-09, «Diferencias por ciclo»: «al ser tres y tantas premisas no queda claro cuál es cuál»). Desde
# el 2026-12-29 todos los grupos de una pregunta van en una sola línea y, con más de ocho preguntas, la lámina avisa que se puede partir con "Continuar desde" (lamina_contraste_grupos.R).

.cg_espec <- function(n = 7L) {
  rot <- c("La FAD fomenta la movilidad estudiantil", "Asesorías de matrícula", "Servicio de salud", "Dotación de recursos suficiente",
           "En la Formación General se fomentan espacios de diálogo y discusión en favor de una formación profesional.",
           "Investigación-creación docente relevante", "Malla con salidas de campo")[seq_len(n)]
  g <- c("Segundo ciclo", "Tercer ciclo", "Cuarto ciclo")
  d <- data.frame(eje = rep(rot, 3), grupo = rep(g, each = n), valor = c(seq(60, 86, length.out = n), seq(75, 100, length.out = n), seq(53, 85, length.out = n)),
                  n_casos = rep(c(139, 25, 115), each = n))
  .espec_contraste(d, base_en = "nota")
}
.cg_render <- function(espec) {
  doc <- officer::read_pptx(system.file("plantillas", "plantilla_16_9.pptx", package = "prosecnurapp"))
  avisos <- character(0)
  doc <- withCallingHandlers(.lam_laminas_contraste(doc, espec, "Diferencias por ciclo", folio = 1)$doc,
                             message = function(m) { avisos <<- c(avisos, conditionMessage(m)); invokeRestart("muffleMessage") })
  out <- tempfile(fileext = ".pptx"); print(doc, target = out)
  list(xml = xml2::read_xml(unz(out, sprintf("ppt/slides/slide%d.xml", length(doc)))), avisos = avisos)
}
.cg_y <- function(xml, nombre) {
  sps <- xml2::xml_find_all(xml, sprintf("//p:sp[p:nvSpPr/p:cNvPr[@name='%s']]", nombre))
  y <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sps, ".//a:off"), "y")) / 914400
  h <- as.numeric(xml2::xml_attr(xml2::xml_find_first(sps, ".//a:ext"), "cy")) / 914400
  y + h / 2
}

test_that("con tres grupos las tres marcas de una pregunta van a la misma altura, con su rótulo", {
  r <- .cg_render(.cg_espec(7L))
  marcas <- sort(.cg_y(r$xml, "puntos:marca"))
  expect_length(marcas, 21L)
  filas <- split(marcas, rep(seq_len(7), each = 3))
  expect_true(all(vapply(filas, function(y) diff(range(y)), 0) <= 0.2))     # dos puntos que se tocarían se separan lo justo para verse
  expect_true(all(diff(vapply(filas, mean, 0)) > 0.4))
  expect_true(all(abs(sort(.cg_y(r$xml, "puntos:rotulo")) - vapply(filas, mean, 0)) < 0.08))
})

test_that("S7: con tres grupos y más de ocho preguntas avisa que se puede partir; con siete no, y nunca se parte sola", {
  # Gonzalo dejó "Diferencias por ciclo" (tres grupos, siete preguntas) en una lámina: partida en 4 y 3 se veía vacía.
  # Con tres grupos la lámina nativa admite hasta nueve preguntas: el aviso sale desde la novena.
  av9 <- character(0)
  withCallingHandlers(.lam_contraste_grupos_aviso(list(grupos = c("a", "b", "c"), rotulos = paste("P", 1:9), modo = "grupos")),
                      message = function(m) { av9 <<- c(av9, conditionMessage(m)); invokeRestart("muffleMessage") })
  expect_true(any(grepl("Con tres grupos y 9 preguntas la lectura se aprieta; puedes partirla en dos láminas con \"Continuar desde\".", av9, fixed = TRUE)))
  r7 <- .cg_render(.cg_espec(7L))
  expect_false(any(grepl("la lectura se aprieta", r7$avisos, fixed = TRUE)))
  expect_length(.cg_y(r7$xml, "puntos:rotulo"), 7L)
})
