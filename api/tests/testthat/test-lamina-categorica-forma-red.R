# Medición v7 (22-12): cinco láminas de DCI de 9 opciones salían del mazo porque al dibujarlas la forma ya no cabía
# (NA) y `.lam_laminas_categorica` reventaba en match.arg. Una forma NA al dibujar va en barras con aviso.

test_that("una forma NA al dibujar pasa a barras y avisa", {
  avisos <- character(0)
  local_mocked_bindings(.pulso_aviso = function(...) avisos <<- c(avisos, paste0(...)))
  expect_identical(.lam_categorica_forma_o_barras(NA_character_), "barras")
  expect_length(avisos, 1L)
  expect_identical(.lam_categorica_forma_o_barras("columnas"), "columnas")
  expect_length(avisos, 1L)
})

test_that("9 opciones de rótulo largo bajo un título de dos líneas con subtítulo siguen en el mazo, nativas y a 12 pt o más", {
  # Medición v7, DCI p20: rótulos de 72, 26, 86, 41, 36, 59, 46, 33 y 11 caracteres, título de 92 y subtítulo de 113.
  # Se decidía nativa sin la cabecera y al dibujar con ella no cabía: la lámina salía del mazo.
  largos <- c(72, 26, 86, 41, 36, 59, 46, 33, 11)
  base <- "Opción con un rótulo que el analista escribió completo para que se lea entero en la lámina sin abreviar nada de lo que dice"
  etq <- vapply(seq_along(largos), function(i) substr(paste(i, base), 1, largos[i]), "")
  set.seed(3); n <- 300
  d <- data.frame(id = seq_len(n), p1 = sample(etq, n, TRUE, prob = rev(seq_along(etq))))
  survey <- data.frame(type = c("integer", "select_one p1"), list_name = c(NA, "p1"), name = c("id", "p1"), label = c("id", "Pregunta"))
  choices <- data.frame(list_name = "p1", name = etq, label = etq)
  titulo <- substr(paste(rep("Ante una duda sobre la gestión de su carrera, ¿a quién acude primero dentro de la facultad?", 2), collapse = " "), 1, 92)
  sub <- substr(paste(rep("Estudiantes de pregrado de los últimos ciclos que respondieron la pregunta sobre a quién acuden ante una duda", 2), collapse = " "), 1, 113)
  out <- tempfile(fileext = ".pptx")
  suppressMessages(suppressWarnings(reporte_ppt_plan(data = d, instrumento = list(survey = survey, choices = choices),
    plan = p_plan(slides = list(p_slide_1_grafico(p_barras_agrupadas(var = "p1"), titulo = titulo, subtitulo = sub))),
    path_ppt = out, mensajes_progreso = FALSE)))
  expect_length(officer::read_pptx(out), 1L)
  expect_equal(nrow(.lam_contar_no_nativas(out)), 0)
  x <- xml2::read_xml(.pptx_leer_parte(out, "ppt/slides/slide1.xml"))
  sz <- as.numeric(xml2::xml_attr(xml2::xml_find_all(x, "//p:sp[p:nvSpPr/p:cNvPr[starts-with(@name,'rotulo')]]//a:rPr", xml2::xml_ns(x)), "sz"))
  if (length(sz)) expect_gte(min(sz, na.rm = TRUE), 1200)
})
